package com.skyplay.addons

import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.ResultReceiver
import android.view.KeyEvent
import android.view.View
import android.widget.*
import com.skyplay.R
import org.json.JSONArray
import org.json.JSONObject

/** Native D-pad channel browser. Browsing never changes playback until OK. */
internal class TVChannelPanel(
  private val activity: PlaybackActivity, private val provider: String,
  initial: JSONObject, private val tune: (JSONObject) -> Unit, private val dismiss: () -> Unit
) : LinearLayout(activity) {
  private val main = Handler(Looper.getMainLooper())
  private var country = initial.getString("country")
  private var sourceId = initial.optString("sourceId").takeIf {it.isNotBlank()}
  private var group: String? = null
  private var selected = initial.getString("id")
  private var focusedId = selected
  private var generation = 0
  private var cursor: String? = null
  private var loading = false
  private var mode = "channels"
  private val requests = mutableSetOf<String>()
  private val channels = mutableListOf<JSONObject>()
  private val rowViews = mutableMapOf<String, TVPanelRow>()
  private val programmes = mutableMapOf<String, JSONArray>()
  private val guideRequests = mutableSetOf<String>()
  private val top = LinearLayout(activity).apply {orientation = HORIZONTAL}
  private val list = LinearLayout(activity).apply {orientation = VERTICAL}
  private val status = TextView(activity).apply {setTextColor(Color.LTGRAY); textSize = 14f}
  private val detail = TextView(activity).apply {setTextColor(Color.LTGRAY); textSize = 14f; setPadding(0, dp(12), 0, 0); maxLines = 5}
  init {
    orientation = VERTICAL; setBackgroundColor(activity.getColor(R.color.tv_panel_background)); setPadding(dp(26), dp(30), dp(26), dp(24)); isSoundEffectsEnabled = false
    addView(TextView(activity).apply {text = activity.getString(R.string.tv_channels); textSize = 32f; setTextColor(Color.WHITE); typeface = Typeface.createFromAsset(activity.assets, "fonts/Jost-Light.ttf"); setPadding(dp(4), 0, 0, dp(14))})
    if (provider == IPTVCore.ID) addView(button(activity.getString(R.string.tv_accounts)) {accounts()}, LayoutParams(-1, dp(44)))
    addView(top, LayoutParams(-1, dp(58)))
    addView(status, LayoutParams(-1, dp(26)))
    addView(ScrollView(activity).apply {isFocusable = false; addView(list)}, LayoutParams(-1, 0, 1f))
    addView(detail)
    addView(TextView(activity).apply {setText(R.string.tv_panel_hint); textSize = 12f; setTextColor(Color.LTGRAY); setPadding(0, dp(12), 0, 0)})
    visibility = GONE
  }
  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
  private fun button(title: String, action: () -> Unit) = TVPanelRow(activity, action).apply {text = title}
  private fun headers() {
    top.removeAllViews()
    top.addView(button(country) {countries()}, LayoutParams(0, -1, 1f))
    top.addView(button(group ?: activity.getString(R.string.tv_all_channels)) {groups()}, LayoutParams(0, -1, 2f))
  }
  fun open() {
    animate().cancel(); visibility = VISIBLE; translationX = -dp(380).toFloat(); animate().translationX(0f).setDuration(240).setInterpolator(android.view.animation.DecelerateInterpolator(1.7f)).start(); headers()
    rowViews.forEach {(id, row) -> row.playing(id == selected)}
    if (channels.isEmpty()) load(false) else {rowViews[selected]?.requestFocus() ?: top.getChildAt(0)?.requestFocus()}
  }
  fun close() {animate().cancel(); animate().translationX(-dp(380).toFloat()).setDuration(180).setInterpolator(android.view.animation.AccelerateInterpolator()).withEndAction {visibility = GONE; dismiss()}.start()}
  fun release() {animate().cancel(); cancel(); main.removeCallbacksAndMessages(null)}
  private fun cancel() {
    generation++; loading = false; guideRequests.clear()
    requests.toList().forEach {id -> activity.startService(Intent(activity, AddonService::class.java).setAction("cancel").putExtra("requestId", id))}
    requests.clear()
  }
  private fun invoke(method: String, args: JSONObject, result: (String?) -> Unit) {
    sourceId?.let {args.put("sourceId", it)}
    val revision = generation; val id = java.util.UUID.randomUUID().toString(); requests.add(id)
    var finished = false
    val timeout = Runnable {if (!finished) {finished = true; requests.remove(id); activity.startService(Intent(activity, AddonService::class.java).setAction("cancel").putExtra("requestId", id)); if (generation == revision) result(null)}}
    val reply = object : ResultReceiver(main) {
      override fun onReceiveResult(code: Int, data: Bundle?) {
        if (finished || revision != generation || code == 2 || code == 3) return
        finished = true; main.removeCallbacks(timeout); requests.remove(id)
        if (AddonStore(activity).enabled(provider)) result(if (code == 0) data?.getString("result") else null) else result(null)
      }
    }
    try {activity.startService(Intent(activity, AddonService::class.java).putExtra("id", provider).putExtra("method", method).putExtra("args", args.toString()).putExtra("requestId", id).putExtra("reply", AddonReply.remote(reply))); main.postDelayed(timeout, if (method == "tvGuide") 70000 else 30000)} catch (_: Exception) {finished = true; requests.remove(id); result(null)}
  }
  private fun load(append: Boolean) {
    if (loading) return
    if (!append) {cancel(); channels.clear(); rowViews.clear(); programmes.clear(); list.removeAllViews(); cursor = null; mode = "channels"}
    loading = true; status.setText(R.string.tv_loading)
    val args = JSONObject().put("country", country); group?.let {args.put("group", it)}; if (append) cursor?.let {args.put("cursor", it)}
    invoke("tvChannels", args) {raw ->
      loading = false
      try {
        require(raw != null); val page = JSONObject(raw); val items = page.getJSONArray("items"); require(items.length() <= 40)
        cursor = page.optString("nextCursor").takeUnless {it.isBlank() || it == "null"}
        for (i in 0 until items.length()) {
          val channel = items.getJSONObject(i); TVPlaybackSession.validateChannel(channel)
          val id = channel.getString("id"); if (rowViews.containsKey(id)) continue
          channels.add(channel)
          val row = button(channel.getString("name") + "\n" + activity.getString(R.string.tv_loading)) {selected = id; tune(channel); close()}
          row.playing(id == selected)
          val baseFocus = row.onFocusChangeListener
          row.setOnFocusChangeListener {view, focused ->
            baseFocus?.onFocusChange(view, focused)
            if (focused) {focusedId = id; details(id); loadGuide(id); if (channels.takeLast(5).any {it.getString("id") == id} && cursor != null) load(true)}
          }
          rowViews[id] = row; list.addView(row)
        }
        status.text = if (channels.isEmpty()) activity.getString(R.string.tv_empty) else ""
        if (!append && visibility == VISIBLE) rowViews[focusedId]?.requestFocus() ?: rowViews.values.firstOrNull()?.requestFocus()
      } catch (_: Exception) {status.setText(R.string.tv_load_error); if (!append) list.addView(button(activity.getString(R.string.playback_retry)) {load(false)})}
    }
  }
  private fun loadGuide(id: String) {
    val start = channels.indexOfFirst {it.getString("id") == id}.coerceAtLeast(0)
    val ids = channels.drop(start).take(8).map {it.getString("id")}.filter {!programmes.containsKey(it) && !guideRequests.contains(it)}
    if (ids.isNotEmpty()) {guideRequests.addAll(ids); guide(JSONArray(ids))}
  }
  private fun guide(ids: JSONArray) {
    invoke("tvGuide", JSONObject().put("ids", ids)) {raw ->
      try {
        val rows = JSONObject(raw ?: "{}").getJSONArray("channels")
        for (i in 0 until rows.length()) {
          val entry = rows.getJSONObject(i); val id = entry.getString("id"); val programs = entry.getJSONArray("programs"); programmes[id] = programs
          val current = (0 until programs.length()).map {programs.getJSONObject(it)}.firstOrNull {it.getLong("startsAt") <= System.currentTimeMillis() && it.getLong("endsAt") > System.currentTimeMillis()}
          val channel = channels.find {it.getString("id") == id}
          rowViews[id]?.text = (channel?.optString("name") ?: id) + "\n" + (current?.optString("title") ?: activity.getString(R.string.tv_no_programme))
        }
        details(focusedId)
      } catch (_: Exception) {for (i in 0 until ids.length()) {val id = ids.getString(i); programmes[id] = JSONArray(); val channel = channels.find {it.getString("id") == id}; rowViews[id]?.text = (channel?.optString("name") ?: id) + "\n" + activity.getString(R.string.tv_no_programme)}; detail.setText(R.string.tv_no_programme)}
      finally {for (i in 0 until ids.length()) guideRequests.remove(ids.getString(i))}
    }
  }
  private fun details(id: String) {
    val schedule = programmes[id] ?: JSONArray(); val clock = java.text.SimpleDateFormat("HH:mm", java.util.Locale.getDefault())
    val next = (0 until schedule.length()).map {schedule.getJSONObject(it)}.filter {it.optLong("endsAt") > System.currentTimeMillis()}.take(3)
    detail.text = if (next.isEmpty()) activity.getString(R.string.tv_no_programme) else next.joinToString("\n") {clock.format(java.util.Date(it.getLong("startsAt"))) + "  " + it.optString("title")}
  }
  private fun countries() {
    cancel(); mode = "countries"; list.removeAllViews(); status.setText(R.string.tv_loading)
    invoke("tvCountries", JSONObject()) {raw ->
      try {
        val items = JSONArray(raw ?: "[]"); require(items.length() <= 300)
        for (i in 0 until items.length()) {val item = items.getJSONObject(i); val code = item.getString("code"); require(code.matches(Regex("[A-Z]{2}"))); list.addView(button(item.getString("name")) {country = code; group = null; headers(); load(false)})}
        status.text = ""; list.getChildAt(0)?.requestFocus()
      } catch (_: Exception) {status.setText(R.string.tv_load_error)}
    }
  }
  private fun accounts() {
    cancel(); mode = "accounts"; list.removeAllViews(); status.setText(R.string.tv_accounts)
    list.addView(button("IPTV.org") {sourceId = null; country = "FR"; group = null; focusedId = ""; headers(); load(false)})
    try {val sources = TVSourceStore(activity, IPTVCore.ID).list(); for (i in 0 until sources.length()) {val source = sources.getJSONObject(i); list.addView(button(source.getString("name")) {sourceId = source.getString("id"); country = source.getString("country"); group = null; focusedId = ""; headers(); load(false)})}} catch (_: Exception) {status.setText(R.string.tv_load_error)}
    list.getChildAt(0)?.requestFocus()
  }
  private fun groups() {
    cancel(); mode = "groups"; list.removeAllViews(); status.setText(R.string.tv_loading)
    invoke("tvChannels", JSONObject().put("country", country)) {raw ->
      try {
        val groups = JSONObject(raw ?: "{}").getJSONArray("groups"); require(groups.length() <= 500)
        list.addView(button(activity.getString(R.string.tv_all_channels)) {group = null; headers(); load(false)})
        for (i in 0 until groups.length()) {val name = groups.getString(i); list.addView(button(name) {group = name; headers(); load(false)})}
        status.text = ""; list.getChildAt(0)?.requestFocus()
      } catch (_: Exception) {status.setText(R.string.tv_load_error)}
    }
  }
  private fun showProgrammes() {
    val channel = channels.find {it.getString("id") == focusedId} ?: return
    val id = focusedId; cancel(); mode = "programmes"; list.removeAllViews(); status.setText(R.string.tv_loading)
    invoke("tvGuide", JSONObject().put("ids", JSONArray().put(id))) {raw ->
      try {
        val rows = JSONObject(raw ?: "{}").getJSONArray("channels")
        val schedule = (0 until rows.length()).map {rows.getJSONObject(it)}.firstOrNull {it.getString("id") == id}?.getJSONArray("programs") ?: JSONArray()
        programmes[id] = schedule
        val clock = java.text.SimpleDateFormat("EEE HH:mm", java.util.Locale.getDefault())
        for (i in 0 until schedule.length()) {
          val programme = schedule.getJSONObject(i)
          val title = clock.format(java.util.Date(programme.getLong("startsAt"))) + "  " + programme.getString("title")
          val row = button(title) {
            val now = System.currentTimeMillis()
            if (programme.getLong("startsAt") <= now && programme.getLong("endsAt") > now) {selected = id; tune(channel); close()}
            else detail.text = programme.optString("description").ifBlank {activity.getString(R.string.tv_live_only)}
          }
          val baseFocus = row.onFocusChangeListener
          row.setOnFocusChangeListener {view, focused -> baseFocus?.onFocusChange(view, focused); if (focused) detail.text = programme.optString("description").ifBlank {activity.getString(R.string.tv_live_only)}}
          list.addView(row)
        }
        status.text = if (schedule.length() == 0) activity.getString(R.string.tv_no_programme) else channel.getString("name")
        list.getChildAt(0)?.requestFocus() ?: top.getChildAt(0)?.requestFocus()
      } catch (_: Exception) {status.setText(R.string.tv_no_programme); top.getChildAt(0)?.requestFocus()}
    }
  }
  fun handleKey(event: KeyEvent): Boolean {
    if (visibility != VISIBLE) return false
    if (event.keyCode == KeyEvent.KEYCODE_BACK) {
      if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {if (mode != "channels") {headers(); load(false)} else close()}
      return true
    }
    if (event.keyCode in listOf(KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT)) {
      if (event.action == KeyEvent.ACTION_DOWN) {
        val direction = when (event.keyCode) {KeyEvent.KEYCODE_DPAD_UP -> View.FOCUS_UP; KeyEvent.KEYCODE_DPAD_DOWN -> View.FOCUS_DOWN; KeyEvent.KEYCODE_DPAD_RIGHT -> View.FOCUS_RIGHT; else -> View.FOCUS_LEFT}
        val next = activity.currentFocus?.focusSearch(direction)
        // Keep focus inside this panel, including at the first and last rows.
        var parent: android.view.ViewParent? = next?.parent
        while (parent != null && parent !== this) parent = parent.parent
        if (parent === this) next?.requestFocus(direction) else if (direction == View.FOCUS_LEFT) {
          close()
        } else if (direction == View.FOCUS_RIGHT) {
          if (mode == "channels" && rowViews.values.any {it.hasFocus()}) showProgrammes() else close()
        }
      }
      return true
    }
    return false
  }
}
