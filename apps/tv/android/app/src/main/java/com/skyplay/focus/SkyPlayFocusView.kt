package com.skyplay.focus

import android.animation.ValueAnimator
import android.graphics.Canvas
import android.graphics.Paint
import android.view.View
import android.view.animation.DecelerateInterpolator
import android.view.animation.PathInterpolator
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import com.skyplay.audio.InterfaceAudio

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
  private val fill = Paint()
  private var frameAlpha = 0f
  private var fade: ValueAnimator? = null
  private var grow: ValueAnimator? = null
  private var selected = false
  private var feedbackEnabled = true
  private var motionEnabled = true
  private var control = false
  internal fun isSelectedTile(): Boolean = selected && feedbackEnabled && !control
  // Arrival only translates; the focus grow owns scale independently.
  private var focusScale = 1f
  private var entranceActive = false
  private var entrancePending = false
  private var entrancePrepared = false
  private var entranceConsumed = false
  private var initialPropsReady = false
  private var entranceHidden = false
  private var entranceDelay = 0L
  private var entranceDuration = 1100L
  private var entranceOffset = 36f * density
  private var entrance: ValueAnimator? = null
  private val launchEntrance = Runnable {
    if (entrancePending && entranceActive && motionEnabled && !control && isAttachedToWindow) {
      entrancePending = false
      entranceConsumed = true
      entrance = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = entranceDuration
        startDelay = entranceDelay
        interpolator = PathInterpolator(0.2f, 0f, 0.2f, 1f)
        addUpdateListener {
          val progress = it.animatedValue as Float
          translationY = entranceOffset * (1f - progress)
          // Keep the entire surface (including its background) hidden through
          // the stagger delay. Reveal only when the slide actually advances.
          val hidden = progress <= 0f
          if (entranceHidden != hidden) {
            if (!hidden) InterfaceAudio.playWelcomeOnce()
            entranceHidden = hidden
            // The first revealed frame must replace the hidden display list.
            // Property alpha alone does not rerecord cached drawing commands.
            invalidate()
          }
          alpha = progress
        }
        start()
      }
    }
  }

  init {
    isFocusable = false
    clipChildren = false
    // Elevation orders the selected tile above siblings, without a shadow.
    outlineProvider = null
  }

  fun setFrameColor(color: Int) { frame.color = color; invalidate() }
  fun setFocusColor(color: Int) { fill.color = color; invalidate() }

  fun setEntranceActive(active: Boolean) {
    if (active == entranceActive) return
    entranceActive = active
    if (active && !entranceConsumed) {
      entrancePending = true
      if (motionEnabled && !control) {
        entranceHidden = true
        alpha = 0f
        invalidate()
      }
    } else if (!active) finishEntrance()
  }

  fun setEntranceDelay(delay: Int) { entranceDelay = delay.coerceIn(0, 600).toLong() }
  fun setEntranceDuration(duration: Int) { entranceDuration = duration.coerceIn(0, 1800).toLong() }
  fun setEntranceOffset(offset: Float) { entranceOffset = offset.coerceIn(0f, 64f) * density }

  fun reconcileEntrance() {
    if (!entrancePending) return
    if (control || !motionEnabled) { finishEntrance(); return }
    if (!entrancePrepared) {
      entranceHidden = true
      alpha = 0f
      translationY = entranceOffset
      entrancePrepared = true
    }
    if (!isAttachedToWindow || width <= 0 || height <= 0) return
    removeCallbacks(launchEntrance)
    postOnAnimation(launchEntrance)
  }

  fun onPropsCommitted() {
    // No first draw before the initial props have selected either the hidden
    // entrance state or the normal visible state. Preparing after drawing a
    // frame would expose the tile once at its final position.
    reconcileEntrance()
    initialPropsReady = true
    invalidate()
  }

  private fun applyScale() {
    scaleX = focusScale
    scaleY = focusScale
  }

  private fun finishEntrance() {
    if (entranceActive || entrancePending) entranceConsumed = true
    removeCallbacks(launchEntrance)
    entrance?.cancel()
    entrance = null
    entrancePending = false
    entrancePrepared = false
    translationY = 0f
    entranceHidden = false
    alpha = 1f
    invalidate()
  }

  fun setFeedbackStyle(style: String?) {
    val next = style == "control"
    if (next == control) return
    control = next
    if (control) finishEntrance()
    updateFeedback(feedbackEnabled && hasFocus(), force = true)
  }

  fun setFeedbackEnabled(enabled: Boolean) {
    feedbackEnabled = enabled
    updateFeedback(enabled && hasFocus())
  }

  fun setMotionEnabled(enabled: Boolean) {
    if (motionEnabled == enabled) return
    motionEnabled = enabled
    if (!enabled) finishEntrance()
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
    if (control) {
      // Commands paint immediately. They never inherit tile growth or a frame.
      frameAlpha = if (focused) 1f else 0f
      focusScale = 1f
      applyScale()
      elevation = 0f
      invalidate()
      return
    }
    elevation = if (focused) density else 0f
    val targetAlpha = if (focused) 1f else 0f
    val targetScale = if (focused) 1.015f else 1f
    if (!motionEnabled || !isAttachedToWindow) {
      frameAlpha = targetAlpha
      focusScale = targetScale
      applyScale()
      invalidate()
      return
    }
    fade = ValueAnimator.ofFloat(frameAlpha, targetAlpha).apply {
      duration = if (focused) 90L else 70L
      interpolator = DecelerateInterpolator()
      addUpdateListener { frameAlpha = it.animatedValue as Float; invalidate() }
      start()
    }
    grow = ValueAnimator.ofFloat(focusScale, targetScale).apply {
      duration = 110L
      interpolator = DecelerateInterpolator()
      addUpdateListener {
        focusScale = it.animatedValue as Float
        applyScale()
      }
      start()
    }
  }

  override fun draw(canvas: Canvas) {
    // dispatchDraw alone would still expose the ReactViewGroup background.
    if (!initialPropsReady || entranceHidden) return
    super.draw(canvas)
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (control && frameAlpha > 0f) {
      canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), fill)
    }
    super.dispatchDraw(canvas)
    if (control || frameAlpha <= 0f) return
    frame.alpha = (frameAlpha * 255).toInt().coerceIn(0, 255)
    val inset = 3f * density // Stroke reaches four dp outside the tile.
    canvas.drawRect(-inset, -inset, width + inset, height + inset, frame)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    reconcileEntrance()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    reconcileEntrance()
  }

  override fun onDetachedFromWindow() {
    finishEntrance()
    // Detaching never rearms the startup animation.
    fade?.cancel()
    grow?.cancel()
    fade = null
    grow = null
    selected = false
    frameAlpha = 0f
    focusScale = 1f
    scaleX = 1f
    scaleY = 1f
    elevation = 0f
    super.onDetachedFromWindow()
  }
}

class SkyPlayFocusManager : ReactViewManager() {
  override fun getName() = "SkyPlayFocus"
  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = SkyPlayFocusView(context)

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    (view as SkyPlayFocusView).onPropsCommitted()
  }

  @ReactProp(name = "entranceActive", defaultBoolean = false)
  fun setEntranceActive(view: ReactViewGroup, active: Boolean) {
    (view as SkyPlayFocusView).setEntranceActive(active)
  }

  @ReactProp(name = "entranceDelay", defaultInt = 0)
  fun setEntranceDelay(view: ReactViewGroup, delay: Int) {
    (view as SkyPlayFocusView).setEntranceDelay(delay)
  }

  @ReactProp(name = "entranceDuration", defaultInt = 1100)
  fun setEntranceDuration(view: ReactViewGroup, duration: Int) {
    (view as SkyPlayFocusView).setEntranceDuration(duration)
  }

  @ReactProp(name = "entranceOffset", defaultFloat = 36f)
  fun setEntranceOffset(view: ReactViewGroup, offset: Float) {
    (view as SkyPlayFocusView).setEntranceOffset(offset)
  }

  @ReactProp(name = "feedbackStyle")
  fun setFeedbackStyle(view: ReactViewGroup, style: String?) {
    (view as SkyPlayFocusView).setFeedbackStyle(style)
  }

  @ReactProp(name = "focusColor", customType = "Color")
  fun setFocusColor(view: ReactViewGroup, color: Int) {
    (view as SkyPlayFocusView).setFocusColor(color)
  }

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
