package com.skyplay.addons

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject
import org.json.JSONArray
import java.lang.ref.WeakReference

/** Host-level status channel, scoped and bounded; messages never request focus. */
object SystemStatus {
  private var react = WeakReference<ReactApplicationContext>(null)
  private val messages = linkedMapOf<String, JSONObject>()
  @Synchronized fun attach(context: ReactApplicationContext) {react = WeakReference(context)}
  @Synchronized fun publish(addon: String, raw: JSONObject) {
    val id = raw.getString("id"); val text = raw.getString("text"); val level = raw.optString("level", "info")
    require(id.matches(Regex("[a-zA-Z0-9_.-]{1,60}")) && text.length in 1..400 && level in listOf("info", "progress", "success", "error"))
    require(text.none {Character.isISOControl(it)})
    val value = JSONObject().put("id", "$addon:$id").put("addonId", addon).put("text", text).put("level", level).put("time", System.currentTimeMillis())
    messages.remove("$addon:$id"); messages["$addon:$id"] = value
    while (messages.size > 16) messages.remove(messages.keys.first())
    emit("skyplaySystemStatus", value.toString())
  }
  @Synchronized fun list(): String = JSONArray(messages.values.filter {System.currentTimeMillis() - it.getLong("time") < if (it.getString("level") == "progress") 3600000L else 15000L}).toString()
  fun catalogueChanged(id: String) {emit("skyplayCatalogueChanged", id)}
  private fun emit(event: String, value: String) {
    val context = react.get() ?: return
    try {context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(event, value)} catch (_: Exception) { /* Job may run before React starts; list() retains its last message. */ }
  }
}
