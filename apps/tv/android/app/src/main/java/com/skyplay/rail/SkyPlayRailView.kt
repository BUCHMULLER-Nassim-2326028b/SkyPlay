package com.skyplay.rail

import android.graphics.Rect
import android.view.Choreographer
import android.view.FocusFinder
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.ScrollView
import com.facebook.react.R
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.scroll.ReactHorizontalScrollView
import java.lang.ref.WeakReference
import kotlin.math.abs
import kotlin.math.roundToInt

/** One native focus space. The camera follows the cursor, never a JS page index. */
class SkyPlayRailView(context: ThemedReactContext) :
    ReactHorizontalScrollView(context), Choreographer.FrameCallback {
  private var motionEnabled = true
  private var destination = 0f
  private var position = 0f
  private var velocity = 0f
  private var previousFrame = 0L
  private var running = false
  private var framedTarget = WeakReference<View>(null)
  private val primaryEntries = mutableMapOf<String, WeakReference<View>>()
  private var verticalViewport = WeakReference<ScrollView>(null)
  private var verticalPosition = 0f
  private var verticalDestination = 0f
  private var verticalVelocity = 0f

  init {
    isHorizontalScrollBarEnabled = false
    overScrollMode = OVER_SCROLL_NEVER
    isFocusable = false
    descendantFocusability = FOCUS_AFTER_DESCENDANTS
  }

  fun setCameraMotionEnabled(enabled: Boolean) {
    motionEnabled = enabled
    if (!enabled) {
      stopCamera()
      position = destination
      scrollTo(destination.roundToInt(), 0)
      verticalViewport.get()?.let { it.scrollTo(it.scrollX, verticalDestination.roundToInt()) }
    }
  }

  fun frameTarget(tag: Int) {
    findViewById<View>(tag)?.let { follow(it) }
  }

  fun currentGroup(): String? = framedTarget.get()?.let { target ->
    groupFor(target)?.let { role(it).removePrefix("skyplay-rail-group-") }
  }

  private fun findGroup(view: View, key: String): ViewGroup? {
    val name = role(view)
    if (name.startsWith("skyplay-rail-group-")) {
      return if (name == "skyplay-rail-group-$key") view as? ViewGroup else null
    }
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        findGroup(view.getChildAt(index), key)?.let { return it }
      }
    }
    return null
  }

  private fun findEntry(view: View, key: String, preferred: String? = null): View? {
    if (view.isFocusable && isPrimary(view) && (preferred == null ||
        role(view) == "skyplay-focus-tile-$key-$preferred" ||
        role(view) == "skyplay-focus-action-$key-$preferred" ||
        role(view).endsWith("-$preferred"))) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        findEntry(view.getChildAt(index), key, preferred)?.let { return it }
      }
    }
    return null
  }

  private fun entryForGroup(key: String, preferred: String?): View? {
    val group = findGroup(this, key) ?: return null
    val saved = primaryEntries["skyplay-rail-group-$key"]?.get()
    return saved?.takeIf { it.isAttachedToWindow && it.isFocusable && groupFor(it) === group }
      ?: preferred?.takeIf { it.isNotEmpty() }?.let { findEntry(group, key, it) }
      ?: findEntry(group, key)
  }

  fun frameGroup(key: String, preferred: String?) {
    val target = entryForGroup(key, preferred) ?: findGroup(this, key) ?: return
    follow(target)
  }

  fun focusGroup(key: String, preferred: String?): Boolean =
    entryForGroup(key, preferred)?.requestFocus(FOCUS_DOWN) ?: false

  override fun requestChildFocus(child: View, focused: View) {
    // The base implementation jumps immediately to the child before animating.
    requestChildFocusWithoutScroll(child, focused)
    val group = groupFor(focused)
    if (group != null && isPrimary(focused)) {
      val key = group.getTag(R.id.view_tag_native_id) as? String
      if (key != null) primaryEntries[key] = WeakReference(focused)
    }
    follow(focused)
  }

  override fun requestChildRectangleOnScreen(child: View, rectangle: Rect, immediate: Boolean): Boolean {
    follow(child)
    return true
  }

  override fun executeKeyEvent(event: KeyEvent): Boolean {
    val direction = when (event.keyCode) {
      KeyEvent.KEYCODE_DPAD_LEFT -> FOCUS_LEFT
      KeyEvent.KEYCODE_DPAD_RIGHT -> FOCUS_RIGHT
      KeyEvent.KEYCODE_DPAD_UP -> FOCUS_UP
      KeyEvent.KEYCODE_DPAD_DOWN -> FOCUS_DOWN
      else -> return super.executeKeyEvent(event)
    }
    if (event.action == KeyEvent.ACTION_DOWN) {
      // Repeated ACTION_DOWN events traverse real native targets without a cooldown.
      val current = findFocus()
      val vertical = direction == FOCUS_UP || direction == FOCUS_DOWN
      val scope = if (current != null && (vertical || isFilter(current))) groupFor(current) ?: this else this
      var next = findAllowed(scope, current, direction, vertical)
      val sourceGroup = current?.let { groupFor(it) }
      val targetGroup = next?.let { groupFor(it) }
      if (!vertical && targetGroup != null && targetGroup !== sourceGroup) {
        val key = targetGroup.getTag(R.id.view_tag_native_id) as? String
        val saved = primaryEntries[key]?.get()
        if (saved != null && saved.isAttachedToWindow && saved.isFocusable && isPrimary(saved) && groupFor(saved) === targetGroup) next = saved
      }
      if (next != null && next !== scope) {
        next.requestFocus(direction)
      } else if (direction == FOCUS_UP) {
        findBar(rootView)?.requestFocus(direction)
      }
    }
    return true
  }

  private fun role(view: View): String = view.getTag(R.id.view_tag_native_id) as? String ?: ""
  private fun isPrimary(view: View): Boolean = role(view).startsWith("skyplay-focus-tile-") || role(view).startsWith("skyplay-focus-action-")
  private fun isFilter(view: View): Boolean = role(view).startsWith("skyplay-focus-filter-")

  private fun findAllowed(scope: ViewGroup, current: View?, direction: Int, vertical: Boolean): View? {
    val blocked = mutableListOf<View>()
    try {
      var next = FocusFinder.getInstance().findNextFocus(scope, current, direction)
      while (next != null && next !== current) {
        if (blocked.contains(next)) return null
        val filter = isFilter(next)
        val currentFilter = current != null && isFilter(current)
        var sameFilterRow = false
        if (filter && current != null && currentFilter && groupFor(next) === groupFor(current)) {
          val source = Rect()
          val target = Rect()
          current.getDrawingRect(source)
          next.getDrawingRect(target)
          scope.offsetDescendantRectToMyCoords(current, source)
          scope.offsetDescendantRectToMyCoords(next, target)
          sameFilterRow = source.top < target.bottom && target.top < source.bottom
        }
        // Horizontal filter navigation stays in its actual row and category.
        // Only primary tiles/actions cross groups in the continuous rail.
        val allowed = if (!vertical && currentFilter) sameFilterRow else isPrimary(next) || (filter && vertical)
        if (allowed) return next
        // Exclude auxiliary/container targets only for this native search. They
        // remain available through their explicit vertical/filter-row flow.
        next.isFocusable = false
        blocked.add(next)
        next = FocusFinder.getInstance().findNextFocus(scope, current, direction)
      }
      return null
    } finally {
      blocked.forEach { it.isFocusable = true }
    }
  }

  private fun groupFor(target: View): ViewGroup? {
    var candidate: View? = target
    while (candidate != null && candidate !== this) {
      val name = candidate.getTag(R.id.view_tag_native_id) as? String
      if (name?.startsWith("skyplay-rail-group-") == true) return candidate as? ViewGroup
      candidate = candidate.parent as? View
    }
    return null
  }

  private fun findBar(view: View): View? {
    if (view.getTag(R.id.view_tag_native_id) == "skyplay-category-bar") return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        findBar(view.getChildAt(index))?.let { return it }
      }
    }
    return null
  }

  private fun follow(target: View) {
    var ancestor = target.parent
    while (ancestor != null && ancestor !== this) ancestor = ancestor.parent
    if (ancestor !== this) return
    framedTarget = WeakReference(target)
    if (width <= 0 || childCount == 0) return
    ensureVerticalTarget(target)
    val rect = Rect()
    val group = groupFor(target) ?: target
    group.getDrawingRect(rect)
    offsetDescendantRectToMyCoords(group, rect)
    val maximum = (getChildAt(0).width - width).coerceAtLeast(0).toFloat()
    destination = (rect.exactCenterX() - width / 2f).coerceIn(0f, maximum)
    if (!motionEnabled) {
      position = destination
      scrollTo(destination.roundToInt(), 0)
      verticalViewport.get()?.let { it.scrollTo(it.scrollX, verticalDestination.roundToInt()) }
    } else if (!running && (abs(destination - scrollX) > 0.5f || abs(verticalDestination - verticalPosition) > 0.5f)) {
      position = scrollX.toFloat()
      velocity = 0f
      previousFrame = 0L
      running = true
      Choreographer.getInstance().postFrameCallback(this)
    }
    // Retargeting an active camera deliberately preserves its position and velocity.
  }

  private fun ensureVerticalTarget(target: View) {
    var ancestor = target.parent
    while (ancestor != null && ancestor !== this && ancestor !is ScrollView) ancestor = ancestor.parent
    val viewport = ancestor as? ScrollView ?: return
    if (viewport.height <= 0 || viewport.childCount == 0) return
    if (verticalViewport.get() !== viewport) {
      verticalViewport = WeakReference(viewport)
      verticalPosition = viewport.scrollY.toFloat()
      verticalVelocity = 0f
    } else if (abs(viewport.scrollY - verticalPosition) > 2f) {
      verticalPosition = viewport.scrollY.toFloat()
      verticalVelocity = 0f
    }
    val rect = Rect()
    target.getDrawingRect(rect)
    viewport.offsetDescendantRectToMyCoords(target, rect)
    val visibleTop = viewport.scrollY + viewport.paddingTop
    val visibleBottom = viewport.scrollY + viewport.height - viewport.paddingBottom
    val delta = when {
      rect.bottom > visibleBottom -> rect.bottom - visibleBottom
      rect.top < visibleTop -> rect.top - visibleTop
      else -> 0
    }
    val maximum = (viewport.getChildAt(0).height - viewport.height).coerceAtLeast(0)
    verticalDestination = (viewport.scrollY + delta).coerceIn(0, maximum).toFloat()
  }

  override fun doFrame(frameTimeNanos: Long) {
    if (!running) return
    val dt = if (previousFrame == 0L) 1f / 60f else
        ((frameTimeNanos - previousFrame) / 1_000_000_000f).coerceIn(0.001f, 0.032f)
    previousFrame = frameTimeNanos
    val acceleration = 260f * (destination - position) - 33f * velocity
    velocity += acceleration * dt
    position += velocity * dt
    scrollTo(position.roundToInt(), 0)
    verticalViewport.get()?.let { viewport ->
      verticalVelocity += (260f * (verticalDestination - verticalPosition) - 33f * verticalVelocity) * dt
      verticalPosition += verticalVelocity * dt
      viewport.scrollTo(viewport.scrollX, verticalPosition.roundToInt())
    }
    val verticalDone = abs(verticalDestination - verticalPosition) < 0.5f && abs(verticalVelocity) < 1.5f
    if (abs(destination - position) < 0.5f && abs(velocity) < 1.5f && verticalDone) {
      scrollTo(destination.roundToInt(), 0)
      verticalViewport.get()?.let { it.scrollTo(it.scrollX, verticalDestination.roundToInt()) }
      stopCamera()
    } else {
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    framedTarget.get()?.let { follow(it) }
  }

  private fun stopCamera() {
    Choreographer.getInstance().removeFrameCallback(this)
    running = false
    previousFrame = 0L
    velocity = 0f
    verticalVelocity = 0f
  }

  override fun onDetachedFromWindow() {
    stopCamera()
    primaryEntries.clear()
    super.onDetachedFromWindow()
  }
}
