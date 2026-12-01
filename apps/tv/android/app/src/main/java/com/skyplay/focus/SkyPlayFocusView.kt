package com.skyplay.focus

import android.animation.ValueAnimator
import android.graphics.Canvas
import android.graphics.Paint
import android.view.View
import android.view.animation.DecelerateInterpolator
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

/** Visual feedback follows native child focus even while JavaScript is busy. */
class SkyPlayFocusView(context: ThemedReactContext) : ReactViewGroup(context) {
  companion object {
    private fun surfaceFor(view: View?): SkyPlayFocusView? {
      var current = view
      while (current != null) {
        if (current is SkyPlayFocusView) return current
        current = current.parent as? View
      }
      return null
    }

    fun onNativeFocusChanged(previous: View?, focused: View?) {
      val old = surfaceFor(previous)
      val next = surfaceFor(focused)
      // Android can transfer focus through a common ancestor without calling
      // clearChildFocus on the old wrapper. The window event is authoritative.
      if (old !== next) old?.updateFeedback(false)
      next?.updateFeedback(next.feedbackEnabled)
    }
  }
  private val density = resources.displayMetrics.density
  private val frame = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = 2f * density
  }
  private var frameAlpha = 0f
  private var fade: ValueAnimator? = null
  private var grow: ValueAnimator? = null
  private var selected = false
  private var feedbackEnabled = true
  private var motionEnabled = true

  init {
    isFocusable = false
    clipChildren = false
    // Elevation orders the selected tile above siblings, without a shadow.
    outlineProvider = null
  }

  fun setFrameColor(color: Int) { frame.color = color; invalidate() }

  fun setFeedbackEnabled(enabled: Boolean) {
    feedbackEnabled = enabled
    updateFeedback(enabled && hasFocus())
  }

  fun setMotionEnabled(enabled: Boolean) {
    if (motionEnabled == enabled) return
    motionEnabled = enabled
    updateFeedback(feedbackEnabled && hasFocus(), force = true)
  }

  override fun requestChildFocus(child: View, focused: View) {
    updateFeedback(feedbackEnabled)
    super.requestChildFocus(child, focused)
  }

  override fun clearChildFocus(child: View) {
    super.clearChildFocus(child)
    updateFeedback(false)
  }

  private fun updateFeedback(focused: Boolean, force: Boolean = false) {
    if (selected == focused && !force) return
    selected = focused
    fade?.cancel()
    grow?.cancel()
    elevation = if (focused) density else 0f
    val targetAlpha = if (focused) 1f else 0f
    val targetScale = if (focused) 1.015f else 1f
    if (!motionEnabled || !isAttachedToWindow) {
      frameAlpha = targetAlpha
      scaleX = targetScale
      scaleY = targetScale
      invalidate()
      return
    }
    fade = ValueAnimator.ofFloat(frameAlpha, targetAlpha).apply {
      duration = if (focused) 90L else 70L
      interpolator = DecelerateInterpolator()
      addUpdateListener { frameAlpha = it.animatedValue as Float; invalidate() }
      start()
    }
    grow = ValueAnimator.ofFloat(scaleX, targetScale).apply {
      duration = 110L
      interpolator = DecelerateInterpolator()
      addUpdateListener {
        val value = it.animatedValue as Float
        scaleX = value
        scaleY = value
      }
      start()
    }
  }

  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    if (frameAlpha <= 0f) return
    frame.alpha = (frameAlpha * 255).toInt().coerceIn(0, 255)
    val inset = 3f * density // Stroke reaches four dp outside the tile.
    canvas.drawRect(-inset, -inset, width + inset, height + inset, frame)
  }

  override fun onDetachedFromWindow() {
    fade?.cancel()
    grow?.cancel()
    fade = null
    grow = null
    selected = false
    frameAlpha = 0f
    scaleX = 1f
    scaleY = 1f
    elevation = 0f
    super.onDetachedFromWindow()
  }
}

class SkyPlayFocusManager : ReactViewManager() {
  override fun getName() = "SkyPlayFocus"
  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = SkyPlayFocusView(context)

  @ReactProp(name = "feedbackEnabled", defaultBoolean = true)
  fun setFeedbackEnabled(view: ReactViewGroup, enabled: Boolean) {
    (view as SkyPlayFocusView).setFeedbackEnabled(enabled)
  }

  @ReactProp(name = "motionEnabled", defaultBoolean = true)
  fun setMotionEnabled(view: ReactViewGroup, enabled: Boolean) {
    (view as SkyPlayFocusView).setMotionEnabled(enabled)
  }

  @ReactProp(name = "frameColor", customType = "Color")
  fun setFrameColor(view: ReactViewGroup, color: Int) {
    (view as SkyPlayFocusView).setFrameColor(color)
  }
}
