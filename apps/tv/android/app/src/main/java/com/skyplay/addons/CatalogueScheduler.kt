package com.skyplay.addons

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.*
import org.json.JSONObject
import java.util.concurrent.*
import java.util.concurrent.atomic.AtomicBoolean
import com.skyplay.R

/** Serial, resumable builds. Periodic jobs use Android's persistent scheduler. */
object CatalogueScheduler {
  private val worker = Executors.newSingleThreadExecutor()
  private val halted = ConcurrentHashMap<String, String>()
  private val controls = ConcurrentHashMap<String, Control>()
  private class Control(val signature: String) {
    val cancelled = AtomicBoolean(false)
    val completion = CompletableFuture<Unit>()
    @Volatile var disconnected = false
    @Volatile var stage = "queued"
    @Volatile var messenger: Messenger? = null
    @Volatile var requestId: String? = null
    fun cancel() {cancelled.set(true); cancelRequest()}
    fun cancelRequest() {try {messenger?.send(Message.obtain().apply {data = Bundle().apply {putString("action", "cancel"); putString("requestId", requestId)}})} catch (_: Exception) {}}
  }
  private fun jobId(context: Context, id: String): Int = synchronized(this) {
    val prefs = context.getSharedPreferences("catalogue-jobs", 0)
    if (prefs.contains(id)) prefs.getInt(id, 0) else {
      val next = prefs.getInt("next", 1000000) + 1
      check(prefs.edit().putInt("next", next).putInt(id, next).commit()); next
    }
  }
  fun hours(context: Context, id: String): Long {
    val store = AddonStore(context); val capability = store.manifest(id).getJSONObject("catalogueSnapshot")
    return store.settings(id).optString(capability.getString("refreshSetting"), capability.optInt("defaultHours", 24).toString()).toLong().also {require(it == 0L || it in 1..720)}
  }
  fun schedule(context: Context, id: String) {
    val store = AddonStore(context)
    val scheduler = context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
    if (!store.enabled(id) || !store.manifest(id).has("catalogueSnapshot")) {scheduler.cancel(jobId(context, id)); cancel(id); return}
    val hours = hours(context, id)
    if (hours == 0L) {scheduler.cancel(jobId(context, id)); return}
    if (scheduler.getPendingJob(jobId(context, id))?.intervalMillis == hours * 3600000L) return
    val extras = PersistableBundle().apply {putString("addonId", id)}
    val info = JobInfo.Builder(jobId(context, id), ComponentName(context, CatalogueJobService::class.java)).setExtras(extras).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setPeriodic(hours * 3600000L).build()
    check(scheduler.schedule(info) == JobScheduler.RESULT_SUCCESS)
  }
  fun status(context: Context, id: String): JSONObject {
    val result = CatalogueStore(context).status(id)
    val control = controls[id]?.takeUnless {it.cancelled.get()}
    if (control != null) {result.put("phase", "building").put("stage", control.stage); result.remove("errorCode")}
    else if (result.getString("phase") == "building") result.put("phase", "paused")
    return result
  }
  private fun errorCode(error: Throwable): String {
    val cause = generateSequence(error) {it.cause}.take(8).last()
    return when {
      cause is android.database.sqlite.SQLiteException -> "CATALOG_STORAGE_ERROR"
      cause is TimeoutException || cause is java.net.SocketTimeoutException -> "ADDON_TIMEOUT"
      cause is IllegalArgumentException || cause is org.json.JSONException -> "CATALOG_INVALID_PAGE"
      cause.message?.matches(Regex("(?:HTTP_[0-9]{3}|NETWORK_[A-Z_]+|ADDON_[A-Z_]+)")) == true -> cause.message!!
      else -> "CATALOG_BUILD_FAILED"
    }
  }
  fun isRunning(id: String) = controls[id]?.cancelled?.get() == false
  fun remove(context: Context, id: String) {(context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler).cancel(jobId(context, id)); cancel(id)}
  fun cancel(id: String) {controls[id]?.let {halted[id] = it.signature; it.cancel()}}
  fun ensure(context: Context, id: String, force: Boolean = false, scheduled: Boolean = false): CompletableFuture<Unit> = synchronized(this) {
    val app = context.applicationContext; val store = AddonStore(app); val manifest = store.manifest(id)
    require(store.enabled(id) && manifest.has("catalogueSnapshot"))
    val prefs = app.getSharedPreferences("catalogue-attempts", 0)
    val failedAt = prefs.getLong("failed:$id", 0)
    if (!force && failedAt > 0 && System.currentTimeMillis() - failedAt < 60000L) return@synchronized CompletableFuture.completedFuture(Unit)
    val config = store.snapshotConfiguration(id)
    val signature = manifest.getString("version") + ":" + config
    controls[id]?.let {if (it.signature == signature && !it.cancelled.get()) return@synchronized it.completion else it.cancel()}
    if (!force && !scheduled && (halted[id] == signature || prefs.getString("blocked:$id", null) == signature)) return@synchronized CompletableFuture.completedFuture(Unit)
    val snapshot = CatalogueStore(app)
    val active = snapshot.active(id)?.let {snapshot.generation(it)}
    val interval = hours(app, id)
    val outdated = active == null || active.optString("version") != manifest.getString("version") || active.optString("config") != config
    val unfinished = snapshot.status(id).getString("phase") in listOf("building", "paused")
    if (!force && !unfinished && !outdated && (interval == 0L || System.currentTimeMillis() - active!!.getLong("created") < interval * 3600000L)) return@synchronized CompletableFuture.completedFuture(Unit)
    if (!force && snapshot.status(id).getString("phase") == "error" && System.currentTimeMillis() - prefs.getLong(id, 0) < 60000L) return@synchronized CompletableFuture.completedFuture(Unit)
    halted.remove(id)
    prefs.edit().putLong(id, System.currentTimeMillis()).remove("failed:$id").remove("blocked:$id").apply()
    val control = Control(signature); controls[id] = control
    worker.execute {try {build(app, id, manifest, config, control)} catch (error: Throwable) {prefs.edit().putLong("failed:$id", System.currentTimeMillis()).putString("blocked:$id", signature).apply(); halted[id] = signature; android.util.Log.e("SkyPlayCatalogue", "Build failed: ${errorCode(error)}"); controls.remove(id, control); control.completion.completeExceptionally(error); SystemStatus.catalogueChanged(id)}}
    control.completion
  }
  private fun build(context: Context, id: String, manifest: JSONObject, config: String, control: Control) {
    val store = AddonStore(context); val snapshots = CatalogueStore(context)
    var generation: String? = null
    val connected = CompletableFuture<Messenger>()
    val connection = object : ServiceConnection {
      override fun onServiceConnected(name: ComponentName, binder: IBinder) {connected.complete(Messenger(binder))}
      override fun onServiceDisconnected(name: ComponentName) {
        control.disconnected = true
        connected.completeExceptionally(IllegalStateException("ADDON_SERVICE_DISCONNECTED"))
      }
      override fun onNullBinding(name: ComponentName) {
        control.disconnected = true
        connected.completeExceptionally(IllegalStateException("ADDON_SERVICE_UNAVAILABLE"))
      }
      override fun onBindingDied(name: ComponentName) {onServiceDisconnected(name)}
    }
    var bound = false
    var failure: Throwable? = null
    fun message(resource: Int, level: String, count: Int? = null) {
      val name = manifest.getString("name")
      val text = if (count == null) context.getString(resource, name) else context.getString(resource, name, count)
      try {SystemStatus.publish(id, JSONObject().put("id", "catalogue").put("text", text).put("level", level))} catch (_: Exception) { /* Feedback never invalidates a committed catalogue. */ }
    }
    try {
      check(!control.cancelled.get() && store.enabled(id))
      generation = snapshots.begin(id, manifest.getString("version"), config).getString("id")
      control.stage = "connecting"
      message(R.string.catalogue_building, "progress")
      bound = context.bindService(Intent(context, AddonService::class.java), connection, Context.BIND_AUTO_CREATE)
      check(bound)
      control.messenger = connected.get(15, TimeUnit.SECONDS)
      while (true) {
        check(!control.cancelled.get() && store.enabled(id) && store.snapshotConfiguration(id) == config)
        val state = snapshots.generation(generation)!!
        if (state.getInt("pages") > 0 && state.isNull("cursor")) break
        val cursor = state.optString("cursor").takeUnless {it.isEmpty() || it == "null"}
        val args = JSONObject(); if (cursor != null) args.put("cursor", cursor)
        var result: JSONObject? = null
        for (attempt in 0..2) {
          control.stage = if (attempt == 0) "fetching" else "retrying"
          try {result = invoke(control, id, args); break} catch (error: Exception) {
            if (control.cancelled.get() || control.disconnected || attempt == 2) throw error
            Thread.sleep((attempt + 1) * 2000L)
          }
        }
        check(!control.cancelled.get() && store.enabled(id) && store.snapshotConfiguration(id) == config)
        control.stage = "saving"
        snapshots.append(generation, result!!)
        message(R.string.catalogue_progress, "progress", snapshots.count(generation))
        if (result.isNull("nextCursor")) break
        Thread.sleep(750)
      }
      control.stage = "publishing"
      synchronized(AddonStore.lifecycleLock) {
        check(!control.cancelled.get() && store.enabled(id) && store.snapshotConfiguration(id) == config && store.manifest(id).getString("version") == manifest.getString("version"))
        snapshots.commit(id, generation, manifest.getJSONObject("catalogueSnapshot").optBoolean("allowEmpty"))
      }
      halted.remove(id, control.signature)
      context.getSharedPreferences("catalogue-attempts", 0).edit().remove("failed:$id").remove("blocked:$id").apply()
      message(R.string.catalogue_ready, "success", snapshots.count(generation))
    } catch (error: Throwable) {
      halted[id] = control.signature
      val code = errorCode(error)
      android.util.Log.e("SkyPlayCatalogue", "Build failed: $code")
      val paused = control.cancelled.get() || !store.enabled(id) || error is InterruptedException
      if (!paused) context.getSharedPreferences("catalogue-attempts", 0).edit().putLong("failed:$id", System.currentTimeMillis()).putString("blocked:$id", control.signature).apply()
      try {if (generation != null) snapshots.phase(generation, if (paused) "paused" else "error", if (paused) null else code)} catch (_: Exception) { /* Retain the active pointer even when storage is unavailable. */ }
      message(if (paused) R.string.catalogue_paused else if (snapshots.active(id) == null) R.string.catalogue_initial_failed else R.string.catalogue_failed, if (paused) "info" else "error")
      failure = IllegalStateException(if (paused) "CATALOG_PAUSED" else code)
    } finally {
      control.requestId = null
      try {if (bound) context.unbindService(connection)} catch (_: Exception) { /* Already disconnected. */ }
      controls.remove(id, control)
      SystemStatus.catalogueChanged(id)
      val problem = failure
      if (problem == null) control.completion.complete(Unit) else control.completion.completeExceptionally(problem)
    }
  }
  private fun invoke(control: Control, id: String, args: JSONObject): JSONObject {
    val output = CompletableFuture<JSONObject>()
    val requestId = "snapshot-" + java.util.UUID.randomUUID().toString(); control.requestId = requestId
    val receiver = object : ResultReceiver(Handler(Looper.getMainLooper())) {
      override fun onReceiveResult(code: Int, bundle: Bundle?) {
        if (code == 2) return
        if (code == 3) {try {SystemStatus.publish(id, JSONObject(bundle?.getString("message") ?: "{}"))} catch (_: Exception) {}; return}
        if (code == 0) try {output.complete(JSONObject(bundle?.getString("result") ?: "{}"))} catch (error: Exception) {output.completeExceptionally(error)}
        else output.completeExceptionally(IllegalStateException(bundle?.getString("error") ?: "CATALOG_BUILD_FAILED"))
      }
    }
    control.messenger!!.send(Message.obtain().apply {data = Bundle().apply {putString("id", id); putString("method", "catalogBuild"); putString("args", args.toString()); putString("requestId", requestId); putParcelable("reply", AddonReply.remote(receiver))}})
    val until = System.nanoTime() + 75000000000L
    while (true) {
      if (control.cancelled.get()) {control.cancel(); error("CATALOG_PAUSED")}
      check(!control.disconnected) {"ADDON_SERVICE_DISCONNECTED"}
      try {return output.get(1, TimeUnit.SECONDS)} catch (error: TimeoutException) {if (System.nanoTime() > until) {control.cancelRequest(); throw error}}
    }
  }
}

class CatalogueJobService : JobService() {
  private val stopped = java.util.Collections.newSetFromMap(ConcurrentHashMap<JobParameters, Boolean>())
  override fun onStartJob(params: JobParameters): Boolean {
    val id = params.extras.getString("addonId") ?: return false
    try {
      CatalogueScheduler.ensure(this, id, scheduled = true).whenComplete {_, _ -> Handler(mainLooper).post {if (!stopped.remove(params)) jobFinished(params, false)}}
    } catch (_: Exception) {return false}
    return true
  }
  override fun onStopJob(params: JobParameters): Boolean {stopped.add(params); params.extras.getString("addonId")?.let {CatalogueScheduler.cancel(it)}; return true}
}
