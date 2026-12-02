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
  override fun onBind(intent: Intent?): IBinder? = null
  @Suppress("DEPRECATION")
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val reply = intent?.getParcelableExtra<ResultReceiver>("reply") ?: return START_NOT_STICKY
    val id = intent.getStringExtra("id") ?: return START_NOT_STICKY
    val method = intent.getStringExtra("method") ?: return START_NOT_STICKY
    val args = intent.getStringExtra("args") ?: "{}"
    worker.execute {
      try {
        require(method in listOf("catalog", "search", "details", "episodes", "sources"))
        require(args.length <= 64000)
        val store = AddonStore(this)
        require(store.enabled(id))
        val metadata = store.manifest(id)
        val domains = metadata.getJSONArray("domains").let { array -> (0 until array.length()).map { array.getString(it) } }
        val deadline = System.nanoTime() + 8_000_000_000L
        val cookies = java.net.CookieManager(null, java.net.CookiePolicy.ACCEPT_ORIGINAL_SERVER)
        val factory = object : ContextFactory() {
          override fun makeContext(): org.mozilla.javascript.Context = super.makeContext().apply {
            optimizationLevel = -1; languageVersion = org.mozilla.javascript.Context.VERSION_ES6
            instructionObserverThreshold = 10000
          }
          override fun observeInstructionCount(context: org.mozilla.javascript.Context, count: Int) {
            if (System.nanoTime() > deadline || Thread.currentThread().isInterrupted) throw EvaluatorException("Addon timeout")
          }
        }
        val output = factory.call<String> { context ->
          context.setClassShutter { false }
          val scope = context.initSafeStandardObjects()
          ScriptableObject.putProperty(scope, "hostGet", object : BaseFunction() {
            override fun call(cx: org.mozilla.javascript.Context, parent: Scriptable, receiver: Scriptable?, arguments: Array<out Any?>): Any {
              require(System.nanoTime() < deadline)
              val url = org.mozilla.javascript.Context.toString(arguments.firstOrNull())
              val referer = arguments.getOrNull(1)?.takeUnless { it is Undefined }?.let { org.mozilla.javascript.Context.toString(it) }
              return String(AddonStore.http(url, domains, referer = referer, cookies = cookies), Charsets.UTF_8)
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
          context.evaluateString(scope, "var skyplay={http:{get:function(url,options){return String(hostGet(url,options&&options.referer));}},url:function(value,base){return hostUrl(value,base);}};", "sdk", 1, null)
          context.evaluateString(scope, File(store.directory(id), "index.js").readText(), "addon", 1, null)
          require(store.enabled(id))
          val addon = ScriptableObject.getProperty(scope, "addon") as? Scriptable ?: error("Missing addon")
          val function = ScriptableObject.getProperty(addon, method) as? Function ?: error("Unsupported operation")
          val json = ScriptableObject.getProperty(scope, "JSON") as Scriptable
          val parse = ScriptableObject.getProperty(json, "parse") as Function
          val stringify = ScriptableObject.getProperty(json, "stringify") as Function
          val argument = parse.call(context, scope, json, arrayOf(args))
          val result = function.call(context, scope, addon, arrayOf(argument))
          val serialized = org.mozilla.javascript.Context.toString(stringify.call(context, scope, json, arrayOf(result)))
          require(serialized.length <= 250000 && store.enabled(id) && System.nanoTime() < deadline)
          serialized
        }
        reply.send(0, Bundle().apply { putString("result", output) })
      } catch (error: Throwable) {
        val messages = generateSequence(error) { it.cause }.take(8).map { it.message ?: "" }.joinToString(" ")
        val code = when { messages.contains("HTTP_403") -> "HTTP_403"; messages.contains("timeout", true) -> "ADDON_TIMEOUT"; else -> "ADDON_ERROR" }
        reply.send(1, Bundle().apply { putString("error", code) })
      }
      finally { stopSelf(startId) }
    }
    return START_NOT_STICKY
  }
  override fun onDestroy() { worker.shutdownNow(); super.onDestroy() }
}
