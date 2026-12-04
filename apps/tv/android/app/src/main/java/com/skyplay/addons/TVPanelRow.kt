package com.skyplay.addons

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import com.skyplay.R

/** Focusable native row with the same hierarchy as the Navigation panel. */
internal class TVPanelRow(context: Context, action: () -> Unit) : LinearLayout(context) {
  private val accent = context.getColor(R.color.playback_accent)
  private val marker = View(context)
  private val title = TextView(context).apply {setTextColor(Color.WHITE); textSize = 20f; typeface = Typeface.createFromAsset(context.assets, "fonts/Jost-Light.ttf"); maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END}
  private val subtitle = TextView(context).apply {setTextColor(context.getColor(R.color.tv_panel_muted)); textSize = 13f; typeface = Typeface.createFromAsset(context.assets, "fonts/Jost-Regular.ttf"); maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END}
  private val progress = View(context)
  private var playing = false
  var text: String = ""
    set(value) {field = value; title.text = value.substringBefore('\n'); subtitle.text = value.substringAfter('\n', ""); subtitle.visibility = if (subtitle.text.isEmpty()) GONE else VISIBLE; contentDescription = value}
  init {
    orientation = HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; isFocusable = true; isClickable = true; isSoundEffectsEnabled = false
    descendantFocusability = FOCUS_BLOCK_DESCENDANTS; minimumHeight = dp(62)
    layoutParams = LayoutParams(-1, dp(68)).apply {bottomMargin = dp(6)}
    addView(marker, LayoutParams(dp(2), -1))
    val body = LinearLayout(context).apply {orientation = VERTICAL; setPadding(dp(16), dp(10), dp(16), dp(10)); gravity = Gravity.CENTER_VERTICAL; addView(title); addView(subtitle)}
    addView(body, LayoutParams(0, -1, 1f)); addView(progress, LayoutParams(dp(3), dp(20)).apply {marginEnd = dp(12)})
    setOnFocusChangeListener { _, _ -> refresh() }; setOnClickListener {action()}; refresh()
  }
  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
  fun playing(value: Boolean) {playing = value; refresh()}
  private fun refresh() {
    background = ColorDrawable(if (hasFocus()) accent else if (playing) context.getColor(R.color.tv_panel_surface) else Color.TRANSPARENT)
    marker.setBackgroundColor(if (playing) accent else Color.TRANSPARENT)
    progress.setBackgroundColor(if (playing) Color.WHITE else Color.TRANSPARENT)
  }
}
