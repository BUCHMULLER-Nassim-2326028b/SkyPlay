package com.skyplay.addons

import android.graphics.Typeface
import android.text.TextUtils
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.TextView
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.skyplay.R

/** Native marquee, no focus and no animation work on the React render loop. */
class SystemStatusView(context: ThemedReactContext) : FrameLayout(context) {
  private val label = TextView(context).apply {
    setTextColor(context.getColor(R.color.system_status_text)); textSize = 13f; isSingleLine = true
    typeface = Typeface.createFromAsset(context.assets, "fonts/Jost-Regular.ttf")
    gravity = Gravity.CENTER_VERTICAL; ellipsize = TextUtils.TruncateAt.MARQUEE; marqueeRepeatLimit = 1; isSelected = true
    isFocusable = false; isSoundEffectsEnabled = false
  }
  init {
    isFocusable = false; isSoundEffectsEnabled = false
    setBackgroundColor(context.getColor(R.color.system_status_background))
    val inset = (8 * resources.displayMetrics.density).toInt()
    addView(android.view.View(context).apply {setBackgroundColor(context.getColor(R.color.playback_accent))}, LayoutParams((2 * resources.displayMetrics.density).toInt(), -1))
    addView(label, LayoutParams(-1, -1).apply {leftMargin = inset; rightMargin = inset})
  }
  fun message(value: String) {label.isSelected = false; label.text = value.take(400); label.isSelected = true}
  fun motion(enabled: Boolean) {label.ellipsize = if (enabled) TextUtils.TruncateAt.MARQUEE else TextUtils.TruncateAt.END; label.isSelected = enabled}
}
class SystemStatusManager : SimpleViewManager<SystemStatusView>() {
  override fun getName() = "SkyPlaySystemStatus"
  override fun createViewInstance(context: ThemedReactContext) = SystemStatusView(context)
  @ReactProp(name = "message") fun setMessage(view: SystemStatusView, value: String?) {view.message(value ?: "")}
  @ReactProp(name = "motionEnabled", defaultBoolean = true) fun setMotion(view: SystemStatusView, enabled: Boolean) {view.motion(enabled)}
}
