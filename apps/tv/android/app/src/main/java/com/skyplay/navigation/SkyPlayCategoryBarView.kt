package com.skyplay.navigation

import com.skyplay.audio.InterfaceAudio

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.text.SpannableString
import android.text.Spanned
import android.text.TextPaint
import android.text.style.CharacterStyle
import android.text.style.ForegroundColorSpan
import android.text.style.UpdateAppearance
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import com.facebook.react.R
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import com.skyplay.rail.SkyPlayRailView
import java.lang.ref.WeakReference
import java.util.WeakHashMap

/** Bar arrows, label feedback, camera and Down restoration run on the UI thread. */
class SkyPlayCategoryBarView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  var groups = emptyList<String>()
  var entries = emptyList<String>()
  var focusScope = ""
  var requestedGroup = ""
  var acknowledgedRevision = 0
  var activeColor = 0
  var selectedColor = 0
    set(value) { field = value; invalidate() }
  var inactiveColor = 0
  private var activeGroup = ""
  private var revision = 0
  private var rail = WeakReference<SkyPlayRailView>(null)
  private var labels = emptyMap<String, TextView>()
  private val underline = Paint()
  private val underlineBounds = Rect()
  private val density = resources.displayMetrics.density
  private var paintedGroup = ""
  private var underlineFocused = false
  private class LabelTint(var color: Int) : CharacterStyle(), UpdateAppearance {
    override fun updateDrawState(paint: TextPaint) { paint.color = color }
  }
  private data class LabelState(val text: CharSequence, val tint: LabelTint)
  private val labelStates = WeakHashMap<TextView, LabelState>()

  companion object {
    private fun barFor(view: View?): SkyPlayCategoryBarView? {
      var current = view
      while (current != null) {
        if (current is SkyPlayCategoryBarView) return current
        current = current.parent as? View
      }
      return null
    }

    fun onNativeFocusChanged(previous: View?, focused: View?) {
      val old = barFor(previous)
      val next = barFor(focused)
      if (old !== next) old?.paintLabels(false)
      next?.let { bar ->
        // Coming Up from a tile must use the actual native group, even if JS
        // has not yet mirrored the last horizontal tile crossing.
        var source = previous
        while (source != null) {
          val id = source.getTag(R.id.view_tag_native_id) as? String
          if (id?.startsWith("skyplay-rail-group-") == true) {
            id.removePrefix("skyplay-rail-group-").takeIf { bar.groups.contains(it) }
              ?.let { bar.activeGroup = it }
            break
          }
          source = source.parent as? View
        }
        bar.paintLabels(true)
      }
    }
  }

  init { isFocusable = false }

  fun reconcile() {
    // A delayed React commit cannot undo newer physical remote presses.
    if (acknowledgedRevision >= revision && groups.contains(requestedGroup)) {
      activeGroup = requestedGroup
      revision = acknowledgedRevision
    }
    paintLabels(hasFocus())
  }

  private fun collectLabels(view: View, group: String? = null, result: MutableMap<String, TextView>) {
    val id = view.getTag(R.id.view_tag_native_id) as? String
    val key = if (id?.startsWith("skyplay-category-label-") == true)
      id.removePrefix("skyplay-category-label-") else group
    if (view is TextView && key != null) { result[key] = view; return }
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) collectLabels(view.getChildAt(index), key, result)
    }
  }

  private fun paintLabels(focused: Boolean) {
    if (paintedGroup != activeGroup || underlineFocused != focused) {
      paintedGroup = activeGroup
      underlineFocused = focused
      invalidate()
    }
    for ((key, label) in labels) {
      val color = if (key != activeGroup) inactiveColor else activeColor
      val state = labelStates[label]
      if (state != null && state.text === label.text) {
        if (state.tint.color != color) {
          state.tint.color = color
          label.invalidate()
        }
      } else {
        // RN stores color in spans; TextView.setTextColor cannot override them.
        // Copy once so RN's shared text cache is never mutated. Subsequent keys
        // change only this paint span, without remeasuring text or changing JS.
        val text = SpannableString(label.text)
        text.getSpans(0, text.length, ForegroundColorSpan::class.java).forEach { text.removeSpan(it) }
        val tint = LabelTint(color)
        text.setSpan(tint, 0, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        label.setText(text, TextView.BufferType.SPANNABLE)
        labelStates[label] = LabelState(label.text, tint)
      }
    }
  }

  private fun findRail(view: View): SkyPlayRailView? {
    if (view is SkyPlayRailView) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) findRail(view.getChildAt(index))?.let { return it }
    }
    return null
  }

  private fun camera(): SkyPlayRailView? {
    rail.get()?.takeIf { it.isAttachedToWindow }?.let { return it }
    return findRail(rootView)?.also { rail = WeakReference(it) }
  }

  private fun findEntry(view: View, scope: String, entry: String): View? {
    val id = view.getTag(R.id.view_tag_native_id) as? String
    if (
      view.isFocusable &&
      view.isShown &&
      (id == "skyplay-focus-tile-$scope-$entry" ||
        id == "skyplay-focus-action-$scope-$entry")
    ) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        findEntry(view.getChildAt(index), scope, entry)?.let { return it }
      }
    }
    return null
  }

  private fun focusEntry(entry: String?): Boolean {
    if (entry.isNullOrEmpty()) return false
    if (focusScope.isEmpty()) return false
    return findEntry(rootView, focusScope, entry)?.requestFocus(View.FOCUS_DOWN) ?: false
  }

  private fun focusNextDown(): Boolean {
    val current = findFocus() ?: return false
    val next = current.focusSearch(View.FOCUS_DOWN) ?: return false
    return next !== current && next.requestFocus(View.FOCUS_DOWN)
  }

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (!hasFocus() || groups.isEmpty()) return super.dispatchKeyEvent(event)
    val horizontal = event.keyCode == KeyEvent.KEYCODE_DPAD_LEFT || event.keyCode == KeyEvent.KEYCODE_DPAD_RIGHT
    if (event.keyCode == KeyEvent.KEYCODE_DPAD_UP) {
      if (event.action == KeyEvent.ACTION_DOWN && SkyPlayToolsView.focusToolsFor(this)) return true
      return super.dispatchKeyEvent(event)
    }
    if (!horizontal && event.keyCode != KeyEvent.KEYCODE_DPAD_DOWN) return super.dispatchKeyEvent(event)
    if (event.action == KeyEvent.ACTION_DOWN) {
      if (!horizontal) {
        val entry = entries.getOrNull(groups.indexOf(activeGroup))
        val rail = camera()
        if (rail?.focusGroup(activeGroup, entry) == true) return true
        if (focusEntry(entry) || focusNextDown()) return true
        return super.dispatchKeyEvent(event)
      } else {
        val index = groups.indexOf(activeGroup)
        val next = index + if (event.keyCode == KeyEvent.KEYCODE_DPAD_RIGHT) 1 else -1
        if (index >= 0 && next in groups.indices) {
          InterfaceAudio.play(if (next > index) "page-right" else "page-left")
          activeGroup = groups[next]
          revision++
          paintLabels(true)
          camera()?.frameGroup(activeGroup, entries.getOrNull(next))
          val payload = Arguments.createMap().apply {
            putString("group", activeGroup)
            putInt("revision", revision)
          }
          reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("skyplayCategoryChanged", payload)
        }
      }
    }
    // Repeated DOWN moves immediately. The matching UP never advances twice.
    return true
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    labels = mutableMapOf<String, TextView>().also { collectLabels(this, result = it) }
    paintLabels(hasFocus())
  }

  override fun dispatchDraw(canvas: Canvas) {
    paintLabels(hasFocus())
    super.dispatchDraw(canvas)
    if (!underlineFocused) return
    val label = labels[activeGroup] ?: return
    label.getDrawingRect(underlineBounds)
    offsetDescendantRectToMyCoords(label, underlineBounds)
    val thickness = 2f * density
    val top = (underlineBounds.bottom + 4f * density).coerceAtMost(height - thickness)
    underline.color = selectedColor
    canvas.drawRect(underlineBounds.left.toFloat(), top, underlineBounds.right.toFloat(), top + thickness, underline)
  }

  override fun onDetachedFromWindow() {
    labels = emptyMap()
    labelStates.clear()
    rail.clear()
    super.onDetachedFromWindow()
  }
}

class SkyPlayCategoryBarManager : ReactViewManager() {
  override fun getName() = "SkyPlayCategoryBar"
  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = SkyPlayCategoryBarView(context)
  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    (view as SkyPlayCategoryBarView).reconcile()
  }

  private fun strings(value: ReadableArray?): List<String> =
    if (value == null) emptyList() else (0 until value.size()).mapNotNull { value.getString(it) }

  @ReactProp(name = "groupKeys")
  fun setGroups(view: ReactViewGroup, value: ReadableArray?) { (view as SkyPlayCategoryBarView).groups = strings(value) }
  @ReactProp(name = "entryIds")
  fun setEntries(view: ReactViewGroup, value: ReadableArray?) { (view as SkyPlayCategoryBarView).entries = strings(value) }
  @ReactProp(name = "focusScope")
  fun setFocusScope(view: ReactViewGroup, value: String?) { (view as SkyPlayCategoryBarView).focusScope = value ?: "" }
  @ReactProp(name = "activeGroup")
  fun setGroup(view: ReactViewGroup, value: String?) { (view as SkyPlayCategoryBarView).requestedGroup = value ?: "" }
  @ReactProp(name = "selectionRevision", defaultInt = 0)
  fun setRevision(view: ReactViewGroup, value: Int) { (view as SkyPlayCategoryBarView).acknowledgedRevision = value }
  @ReactProp(name = "activeColor", customType = "Color")
  fun setActiveColor(view: ReactViewGroup, value: Int) { (view as SkyPlayCategoryBarView).activeColor = value }
  @ReactProp(name = "selectedColor", customType = "Color")
  fun setSelectedColor(view: ReactViewGroup, value: Int) { (view as SkyPlayCategoryBarView).selectedColor = value }
  @ReactProp(name = "inactiveColor", customType = "Color")
  fun setInactiveColor(view: ReactViewGroup, value: Int) { (view as SkyPlayCategoryBarView).inactiveColor = value }
}
