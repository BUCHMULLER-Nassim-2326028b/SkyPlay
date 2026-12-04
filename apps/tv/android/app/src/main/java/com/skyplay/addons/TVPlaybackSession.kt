package com.skyplay.addons

import android.content.Context
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

internal object TVPlaybackSession {
  fun validateChannel(channel: JSONObject) {
    require(channel.getString("id").length in 1..150 && channel.getString("name").length in 1..150)
    require(channel.getString("country").matches(Regex("[A-Z]{2}")))
    val groups = channel.getJSONArray("groups"); require(groups.length() <= 12)
    for (i in 0 until groups.length()) require(groups.getString(i).length in 1..80)
    val streams = channel.getJSONArray("streams"); require(streams.length() in 1..5)
    for (i in 0 until streams.length()) {val stream = streams.getJSONObject(i); require(stream.getString("format") in listOf("hls", "mpegts")); PlaybackActivity.validate(stream, true)}
  }
  fun validate(context: Context, data: JSONObject) {
    require(data.toString().length <= 200000)
    val id = data.getString("providerId"); val store = AddonStore(context)
    require(store.enabled(id) && store.manifest(id).optString("category") == "live-tv")
    validateChannel(data.getJSONObject("channel"))
    data.getJSONObject("channel").optString("sourceId").takeIf {it.isNotBlank()}?.let {sourceId -> val sources = TVSourceStore(context, id).list(); require((0 until sources.length()).any {sources.getJSONObject(it).getString("id") == sourceId})}
    val channels = data.getJSONArray("channels"); require(channels.length() <= 40)
    for (i in 0 until channels.length()) validateChannel(channels.getJSONObject(i))
  }
  fun source(channel: JSONObject, index: Int = 0): JSONObject = JSONObject(channel.getJSONArray("streams").getJSONObject(index).toString()).put("label", channel.getString("name")).put("title", channel.getString("name"))
  fun remember(context: Context, provider: String, channel: JSONObject) {
    val value = JSONObject().put("providerId", provider).put("channel", channel).toString()
    try {PrivateData.write(File(context.filesDir, "tv-last-v2.enc"), value, "tv-history")} catch (_: Exception) { /* Playback remains available if storage is full. */ }
  }
  fun last(context: Context): String = PrivateData.read(File(context.filesDir, "tv-last-v2.enc"), "tv-history") ?: File(context.filesDir, "tv-last-v1.json").takeIf {it.isFile && it.length() <= 64000}?.readText() ?: ""
}
