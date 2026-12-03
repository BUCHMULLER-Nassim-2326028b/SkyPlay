package com.skyplay.addons

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.ResultReceiver
import com.facebook.react.bridge.*
import java.util.concurrent.Executors

class AddonModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val worker = Executors.newSingleThreadExecutor()
  private var picker: Promise? = null
  private val main = Handler(Looper.getMainLooper())
  private val cancellations = mutableMapOf<String, () -> Unit>()
  private val listener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != 4701) return
      val promise = picker ?: return
      picker = null
      val uri = data?.data
      if (resultCode != Activity.RESULT_OK || uri == null) { promise.resolve(null); return }
      execute(promise) { context.contentResolver.openInputStream(uri)?.use { AddonStore(context).install(it) } ?: error("Read failed") }
    }
  }
  init { context.addActivityEventListener(listener) }
  override fun getName() = "SkyPlayAddons"
  private fun execute(promise: Promise, task: () -> Any?) {
    worker.execute { try { promise.resolve(task()) } catch (_: Exception) { promise.reject("ADDON_ERROR", "Addon operation failed") } }
  }
  @ReactMethod fun list(promise: Promise) = execute(promise) { AddonStore(context).list() }
  @ReactMethod fun cancel() { context.stopService(Intent(context, AddonService::class.java)) }
  @ReactMethod fun setEnabled(id: String, enabled: Boolean, promise: Promise) = execute(promise) { AddonStore(context).setEnabled(id, enabled); null }
  @ReactMethod fun remove(id: String, promise: Promise) = execute(promise) { AddonStore(context).remove(id); null }
  @ReactMethod fun installDownload(url: String, hash: String, id: String, version: String, promise: Promise) = execute(promise) { AddonStore(context).download(url, hash, id, version) }
  @ReactMethod fun pickPackage(promise: Promise) {
    val activity = context.currentActivity
    if (activity == null || picker != null) { promise.reject("PICKER_BUSY", "No picker available"); return }
    picker = promise
    main.post {
      try {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "application/zip"; putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream")) }
        activity.startActivityForResult(intent, 4701)
      } catch (_: Exception) { picker = null; promise.reject("PICKER_ERROR", "No file picker available") }
    }
  }
  @ReactMethod fun cancelRequest(requestId: String) {
    main.post {
      cancellations.remove(requestId)?.invoke()
      try { context.startService(Intent(context, AddonService::class.java).setAction("cancel").putExtra("requestId", requestId)) } catch (_: Exception) { /* A stopped/background host still rejects the JS request. */ }
    }
  }
  @ReactMethod fun invokeRequest(id: String, method: String, arguments: String, requestId: String, promise: Promise) = dispatch(id, method, arguments, requestId, promise)
  @ReactMethod fun invoke(id: String, method: String, arguments: String, promise: Promise) = dispatch(id, method, arguments, java.util.UUID.randomUUID().toString(), promise)
  private fun dispatch(id: String, method: String, arguments: String, requestId: String, promise: Promise) {
    main.post {
      var completed = false
      val timeout = Runnable { if (!completed) { completed = true; cancelRequest(requestId); promise.reject("ADDON_TIMEOUT", "Addon timed out") } }
      val receiver = object : ResultReceiver(main) {
        override fun onReceiveResult(code: Int, data: Bundle?) {
          if (completed) return
          if (code == 2) { main.removeCallbacks(timeout); main.postDelayed(timeout, if (method == "sources") 190000L else if (method == "episodes") 70000L else 30000L); return }
          completed = true; main.removeCallbacks(timeout); cancellations.remove(requestId)
          if (code == 0 && AddonStore(context).enabled(id)) promise.resolve(data?.getString("result"))
          else {val code = data?.getString("error") ?: "ADDON_ERROR"; promise.reject(code, code)}
        }
      }
      cancellations[requestId] = { if (!completed) {completed = true; main.removeCallbacks(timeout); promise.reject("ADDON_CANCELLED", "Request cancelled")} }
      try {
        require(arguments.length <= 64000)
        val intent = Intent(context, AddonService::class.java).putExtra("id", id).putExtra("method", method).putExtra("args", arguments).putExtra("reply", receiver).putExtra("requestId", requestId)
        context.startService(intent); main.postDelayed(timeout, 45000)
      } catch (_: Exception) { completed = true; cancellations.remove(requestId); promise.reject("ADDON_ERROR", "Addon unavailable") }
    }
  }
  @ReactMethod fun play(source: String, promise: Promise) {
    try {
      val data = org.json.JSONObject(source)
      PlaybackActivity.validate(data)
      val activity = context.currentActivity ?: error("No activity")
      main.post { activity.startActivity(Intent(activity, PlaybackActivity::class.java).putExtra("source", source)); promise.resolve(null) }
    } catch (_: Exception) { promise.reject("PLAYBACK_ERROR", "Playback unavailable") }
  }
  override fun invalidate() {
    context.removeActivityEventListener(listener)
    picker?.reject("CANCELLED", "Module closed"); picker = null
    main.post { cancellations.values.toList().forEach { it() }; cancellations.clear(); context.stopService(Intent(context, AddonService::class.java)) }
    worker.shutdownNow(); super.invalidate()
  }
}
