package com.skyplay.addons

import android.app.Service
import android.content.Intent
import android.os.Bundle
import android.os.IBinder
import android.os.ResultReceiver
import org.json.JSONObject
import org.mozilla.javascript.*
import org.mozilla.javascript.Function
import java.io.File
import java.util.concurrent.Executors

/** Separate process reduces UI coupling; it is not an Android UID sandbox. */
class AddonService : Service() {
  private val worker = Executors.newSingleThreadExecutor()
  private val resolver = Executors.newSingleThreadExecutor()
  private val indexer = Executors.newSingleThreadExecutor()
  private val enrichment = Executors.newSingleThreadExecutor()
  private val guideWorker = Executors.newSingleThreadExecutor()
  private class Request {
    val cancelled = java.util.concurrent.atomic.AtomicBoolean(false)
    val connection = java.util.concurrent.atomic.AtomicReference<java.net.HttpURLConnection?>(null)
    var future: java.util.concurrent.Future<*>? = null
    fun cancel() { cancelled.set(true); connection.getAndSet(null)?.disconnect(); future?.cancel(true) }
  }
  private val requests = java.util.concurrent.ConcurrentHashMap<String, Request>()
  private fun stopIfIdle() { android.os.Handler(mainLooper).post { if (requests.isEmpty()) stopSelf() } }
  override fun onBind(intent: Intent?): IBinder = android.os.Messenger(android.os.Handler(mainLooper) {message ->
    val payload = message.data.apply {classLoader = AddonService::class.java.classLoader}
    val request = Intent().putExtras(payload).apply {setExtrasClassLoader(AddonService::class.java.classLoader)}
    request.action = payload.getString("action")
    onStartCommand(request, 0, 0)
    true
  }).binder
  @Suppress("DEPRECATION")
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val requestId = intent?.getStringExtra("requestId") ?: java.util.UUID.randomUUID().toString()
    if (intent?.action == "cancel") {
      requests.remove(requestId)?.cancel(); stopIfIdle(); return START_NOT_STICKY
    }
    val reply = intent?.getParcelableExtra<ResultReceiver>("reply") ?: return START_NOT_STICKY
    val id = intent.getStringExtra("id") ?: return START_NOT_STICKY
    val method = intent.getStringExtra("method") ?: return START_NOT_STICKY
    val args = intent.getStringExtra("args") ?: "{}"
    val request = Request()
    requests[requestId] = request
    val resolution = method == "sources"
    request.future = (if (resolution) resolver else if (method == "tvGuide") guideWorker else if (method == "catalogBuild") indexer else if (method == "metadata" || method == "metadataGenres") enrichment else worker).submit {
      val budget = if (resolution) 180000L else if (method == "episodes" || method == "catalogBuild" || method == "tvGuide") 60000L else 20000L
      reply.send(2, Bundle())
      val deadline = System.nanoTime() + budget * 1_000_000L
      var stage = "VALIDATION"
      try {
        require(method in listOf("catalog", "search", "details", "episodes", "sources", "filters", "metadata", "metadataGenres", "catalogBuild", "tvCountries", "tvChannels", "tvGuide"))
        require(args.length <= 64000)
        val store = AddonStore(this)
        require(store.enabled(id))
        val metadata = store.manifest(id)
        if (method.startsWith("tv")) require(metadata.optString("category") == "live-tv")
        val personalSources = id == IPTVCore.ID
        val sourceStore = if (personalSources) TVSourceStore(this, id) else null
        val privateOrigins = sourceStore?.origins() ?: emptySet()
        val httpCache = AddonHttpCache(this, id, metadata.getString("version"), personalSources)
        if (method == "metadata" || method == "metadataGenres") require(metadata.optString("category") == "metadata")
        if (method == "catalogBuild") require(metadata.has("catalogueSnapshot"))
        val domains = metadata.getJSONArray("domains").let { array -> (0 until array.length()).map { array.getString(it) } }
        val cookies = java.net.CookieManager(null, java.net.CookiePolicy.ACCEPT_ORIGINAL_SERVER)
        val factory = object : ContextFactory() {
          override fun makeContext(): org.mozilla.javascript.Context = super.makeContext().apply {
            optimizationLevel = -1; languageVersion = org.mozilla.javascript.Context.VERSION_ES6
            instructionObserverThreshold = 10000
          }
          override fun observeInstructionCount(context: org.mozilla.javascript.Context, count: Int) {
            if (System.nanoTime() > deadline || request.cancelled.get() || Thread.currentThread().isInterrupted) throw EvaluatorException("Addon timeout")
          }
        }
        stage = "RUNTIME"
        val output = factory.call<String> { context ->
          context.setClassShutter { false }
          val scope = context.initSafeStandardObjects()
          var statusCount = 0
          ScriptableObject.putProperty(scope, "hostStatus", object : BaseFunction() {
            override fun call(cx: org.mozilla.javascript.Context, parent: Scriptable, receiver: Scriptable?, arguments: Array<out Any?>): Any {
              require(!request.cancelled.get() && store.enabled(id) && System.nanoTime() < deadline && ++statusCount <= 20)
              val raw = org.mozilla.javascript.Context.toString(arguments.firstOrNull()); require(raw.length <= 1200)
              val value = JSONObject(raw); require(value.getString("text").length in 1..400 && value.getString("id").matches(Regex("[a-zA-Z0-9_.-]{1,60}")))
              reply.send(3, Bundle().apply {putString("message", value.toString())}); return Undefined.instance
            }
          })
          ScriptableObject.putProperty(scope, "hostGet", object : BaseFunction() {
            override fun call(cx: org.mozilla.javascript.Context, parent: Scriptable, receiver: Scriptable?, arguments: Array<out Any?>): Any {
              require(System.nanoTime() < deadline && !request.cancelled.get())
              val url = org.mozilla.javascript.Context.toString(arguments.firstOrNull())
              val referer = arguments.getOrNull(1)?.takeUnless { it is Undefined }?.let { org.mozilla.javascript.Context.toString(it) }
              val cacheSeconds = (arguments.getOrNull(2) as? Number)?.toLong()?.coerceIn(0, 86400) ?: 0L
              val uri = java.net.URI(url)
              require(uri.rawUserInfo == null && (privateOrigins.contains(TVSourceStore.origin(uri)) || uri.scheme == "https" && (uri.port == -1 || uri.port == 443) && domains.contains(uri.host)))
              if (cacheSeconds > 0 && referer == null && !metadata.has("credentials")) httpCache.read(url, cacheSeconds)?.let { return String(it, Charsets.UTF_8) }
              stage = "HTTP"
              var downloaded = true
              val bytes = try { AddonStore.http(url, domains, limit = if (method == "tvGuide" || personalSources) 16_000_000 else 2_000_000, referer = referer, cookies = cookies, privateOrigins = privateOrigins,
                connectMs = if (resolution || method == "episodes" || method == "tvGuide") 15000 else 4000, readMs = if (resolution || method == "tvGuide") 30000 else if (method == "episodes") 20000 else 8000,
                cancelled = { request.cancelled.get() || System.nanoTime() > deadline || !store.enabled(id) },
                connected = { connection ->
                  stage = "CREDENTIAL"
                  metadata.optJSONObject("credentials")?.let { credential ->
                    if (connection.url.host == credential.getString("domain")) connection.setRequestProperty("Authorization", "Bearer ${MetadataCredentials.read(this@AddonService, id, credential.getString("domain"))}")
                  }
                  stage = "HTTP"
                  request.connection.set(connection); if (request.cancelled.get()) connection.disconnect() })
              } catch (error: Exception) {
                if (request.cancelled.get() || System.nanoTime() > deadline || !store.enabled(id) || cacheSeconds <= 0 || referer != null || metadata.has("credentials")) throw error
                downloaded = false
                httpCache.read(url, 7 * 86400) ?: throw error
              }
              require(!request.cancelled.get() && store.enabled(id))
              if (downloaded && cacheSeconds > 0 && referer == null && !metadata.has("credentials")) httpCache.put(url, bytes)
              return String(bytes, Charsets.UTF_8)
            }
          })
          ScriptableObject.putProperty(scope, "hostUrl", object : BaseFunction() {
            override fun call(cx: org.mozilla.javascript.Context, parent: Scriptable, receiver: Scriptable?, arguments: Array<out Any?>): Any {
              val input = org.mozilla.javascript.Context.toString(arguments.firstOrNull())
              val base = arguments.getOrNull(1)?.takeUnless { it is Undefined }?.let { java.net.URI(org.mozilla.javascript.Context.toString(it)) }
              val uri = (base?.resolve(input) ?: java.net.URI(input)).normalize()
              require(uri.scheme in listOf("https", "http") && uri.host != null)
              val result = cx.newObject(parent)
              val user = uri.rawUserInfo?.split(':', limit = 2) ?: emptyList()
              mapOf("href" to uri.toASCIIString(), "hostname" to uri.host, "protocol" to "${uri.scheme}:", "pathname" to (uri.rawPath ?: "/"), "username" to (user.getOrNull(0) ?: ""), "password" to (user.getOrNull(1) ?: ""), "port" to (if (uri.port < 0) "" else uri.port.toString())).forEach { (key, value) -> ScriptableObject.putProperty(result, key, value) }
              return result
            }
          })
          context.evaluateString(scope, "var skyplay={status:{publish:function(message){hostStatus(JSON.stringify(message));}},http:{get:function(url,options){return String(hostGet(url,options&&options.referer,options&&options.cacheSeconds));}},url:function(value,base){return hostUrl(value,base);}};", "sdk", 1, null)
          context.evaluateString(scope, "skyplay.settings={get:function(key){return JSON.parse(" + org.json.JSONObject.quote(store.settings(id).toString()) + ")[key];}};", "settings", 1, null)
          sourceStore?.let {context.evaluateString(scope, "skyplay.sources={list:function(){return JSON.parse(" + JSONObject.quote(it.list().toString()) + ");}};", "sources", 1, null)}
          context.evaluateString(scope, if (id == IPTVCore.ID) IPTVCore.code(this@AddonService) else File(store.directory(id), "index.js").readText(), "provider", 1, null)
          require(store.enabled(id))
          val addon = ScriptableObject.getProperty(scope, "addon") as? Scriptable ?: error("Missing addon")
          val function = ScriptableObject.getProperty(addon, method) as? Function ?: error("Unsupported operation")
          val json = ScriptableObject.getProperty(scope, "JSON") as Scriptable
          val parse = ScriptableObject.getProperty(json, "parse") as Function
          val stringify = ScriptableObject.getProperty(json, "stringify") as Function
          val argument = parse.call(context, scope, json, arrayOf(args))
          stage = "INVOKE"
          val result = function.call(context, scope, addon, arrayOf(argument))
          val serialized = org.mozilla.javascript.Context.toString(stringify.call(context, scope, json, arrayOf(result)))
          require(serialized.length <= 250000 && store.enabled(id) && !request.cancelled.get() && System.nanoTime() < deadline)
          serialized
        }
        reply.send(0, Bundle().apply { putString("result", output) })
      } catch (error: Throwable) {
        val causes = generateSequence(error) { it.cause }.take(8).toList()
        val messages = generateSequence(error) { it.cause }.take(8).map { it.message ?: "" }.joinToString(" ")
        val code = when { causes.any {it is java.net.UnknownHostException} -> "NETWORK_DNS"; causes.any {it is javax.net.ssl.SSLException} -> "NETWORK_TLS"; causes.any {it is java.net.SocketTimeoutException} -> "ADDON_TIMEOUT"; causes.filterIsInstance<AddonHttpException>().isNotEmpty() -> "HTTP_${causes.filterIsInstance<AddonHttpException>().first().status}"; request.cancelled.get() -> "ADDON_CANCELLED"; System.nanoTime() > deadline -> "ADDON_TIMEOUT"; messages.contains("HTTP_401") -> "HTTP_401"; messages.contains("HTTP_403") -> "HTTP_403"; messages.contains("timeout", true) -> "ADDON_TIMEOUT"; messages.contains("Unsupported operation") -> "ADDON_METHOD_UNSUPPORTED"; messages.contains("UnknownHostException") -> "NETWORK_DNS"; messages.contains("SSLHandshakeException") || messages.contains("CertPathValidatorException") -> "NETWORK_TLS"; else -> "ADDON_${stage}_${causes.last().javaClass.simpleName.uppercase().replace(Regex("[^A-Z0-9_]"), "").take(32)}" }
        reply.send(1, Bundle().apply { putString("error", code) })
      }
      finally { requests.remove(requestId); stopIfIdle() }
    }
    return START_NOT_STICKY
  }
  override fun onDestroy() { requests.values.forEach { it.cancel() }; requests.clear(); worker.shutdownNow(); resolver.shutdownNow(); enrichment.shutdownNow(); guideWorker.shutdownNow(); indexer.shutdownNow(); super.onDestroy() }
}
