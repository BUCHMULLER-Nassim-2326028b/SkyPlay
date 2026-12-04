package com.skyplay.addons

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URI

/** Explicit user connections; credentials never enter ordinary package settings. */
internal class TVSourceStore(private val context: Context, private val addon: String) {
  private fun file(): File {AddonStore(context).directory(addon); return File(context.filesDir, "$addon.iptv.enc")}
  private fun allowed() {require(addon == IPTVCore.ID)}
  fun list(): JSONArray {allowed();
    val current = PrivateData.read(file(), addon)
    if (current != null) return JSONArray(current)
    val legacy = File(context.filesDir, "org.skyplay.iptv-org.iptv.enc")
    val previous = PrivateData.read(legacy, "org.skyplay.iptv-org")
    if (previous != null) PrivateData.write(file(), previous, addon)
    return JSONArray(previous ?: "[]")
  }
  fun origins(): Set<String> = list().let {values -> (0 until values.length()).flatMap {index -> val item = values.getJSONObject(index); listOfNotNull(item.optString("url").takeIf {it.isNotBlank()}, item.optString("epgUrl").takeIf {it.isNotBlank()})}.map {origin(URI(it))}.toSet()}
  fun save(raw: String) = synchronized(AddonStore.lifecycleLock) {
    allowed(); require(raw.length <= 64000); val value = JSONObject(raw)
    require(value.getString("id").matches(Regex("[a-zA-Z0-9_-]{1,60}")))
    require(value.getString("name").length in 1..80 && value.getString("country").matches(Regex("[A-Z]{2}")))
    require(value.getString("type") in listOf("m3u", "xtream"))
    fun validateUrl(key: String) {val text = value.getString(key); val uri = URI(text); require(text.length <= 2048 && uri.scheme in listOf("http", "https") && uri.host != null && uri.rawUserInfo == null && uri.rawFragment == null)}
    validateUrl("url"); if (value.has("epgUrl")) validateUrl("epgUrl")
    if (value.getString("type") == "xtream") {require(value.getString("username").length in 1..200 && value.getString("password").length in 1..200); require(URI(value.getString("url")).rawQuery == null)}
    val old = list(); val result = JSONArray(); var replaced = false
    for (i in 0 until old.length()) {val item = old.getJSONObject(i); if (item.getString("id") == value.getString("id")) {result.put(value); replaced = true} else result.put(item)}
    if (!replaced) result.put(value); require(result.length() <= 20)
    PrivateData.write(file(), result.toString(), addon)
  }
  fun remove(sourceId: String) = synchronized(AddonStore.lifecycleLock) {
    val old = list(); val result = JSONArray()
    for (i in 0 until old.length()) if (old.getJSONObject(i).getString("id") != sourceId) result.put(old.getJSONObject(i))
    PrivateData.write(file(), result.toString(), addon)
  }
  companion object {fun origin(uri: URI): String = "${uri.scheme}://${uri.host}:${if (uri.port >= 0) uri.port else if (uri.scheme == "https") 443 else 80}"}
}
