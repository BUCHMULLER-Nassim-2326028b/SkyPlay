package com.skyplay.navigation

import android.view.FocusFinder
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import com.facebook.react.R
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import java.lang.ref.WeakReference
import java.util.Collections
import java.util.WeakHashMap

/** React supplies the commands; Android owns spatial access to the tools row. */
class SkyPlayToolsView(context: ThemedReactContext) : ReactViewGroup(context) {
  var navigationEnabled = true
  private var lastTool = WeakReference<View>(null)
  private var bar = WeakReference<View>(null)

  companion object {
    private val rows = Collections.newSetFromMap(WeakHashMap<SkyPlayToolsView, Boolean>())
    private fun isBar(view: View?): Boolean =
      view?.getTag(R.id.view_tag_native_id) == "skyplay-category-bar"

    fun focusToolsFor(source: View): Boolean {
      return rows.firstOrNull {
        it.navigationEnabled && it.isAttachedToWindow && it.rootView === source.rootView
      }?.focusEntry() ?: false
    }
  }

  init { isFocusable = false }

  override fun addFocusables(views: ArrayList<View>, direction: Int, focusableMode: Int) {
    // Read the real window focus, never a delayed React focusLayer commit.
    // Explicit focus restoration remains possible through requestTVFocus.
    if (navigationEnabled && (hasFocus() || isBar(rootView.findFocus()))) {
      super.addFocusables(views, direction, focusableMode)
    }
  }

  override fun requestChildFocus(child: View, focused: View) {
    lastTool = WeakReference(focused)
    super.requestChildFocus(child, focused)
  }

  private fun focusEntry(): Boolean {
    val saved = lastTool.get()
    if (saved != null && saved.isAttachedToWindow && saved.isFocusable && saved.isShown) {
      return saved.requestFocus(FOCUS_UP)
    }
    val targets = ArrayList<View>()
    // Entry is explicitly requested by the category bar; include actual children.
    super.addFocusables(targets, FOCUS_DOWN, FOCUSABLES_ALL)
    return targets.firstOrNull { it !== this }?.requestFocus(FOCUS_UP) ?: false
  }

  private fun findBar(view: View): View? {
    if (isBar(view)) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) findBar(view.getChildAt(index))?.let { return it }
    }
    return null
  }

  private fun categoryBar(): View? {
    bar.get()?.takeIf { it.isAttachedToWindow }?.let { return it }
    return findBar(rootView)?.also { bar = WeakReference(it) }
  }

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (!navigationEnabled || !hasFocus()) return super.dispatchKeyEvent(event)
    val direction = when (event.keyCode) {
      KeyEvent.KEYCODE_DPAD_LEFT -> FOCUS_LEFT
      KeyEvent.KEYCODE_DPAD_RIGHT -> FOCUS_RIGHT
      KeyEvent.KEYCODE_DPAD_UP -> FOCUS_UP
      KeyEvent.KEYCODE_DPAD_DOWN -> FOCUS_DOWN
      else -> return super.dispatchKeyEvent(event)
    }
    if (event.action == KeyEvent.ACTION_DOWN) {
      if (direction == FOCUS_DOWN) {
        categoryBar()?.requestFocus(direction)
      } else if (direction != FOCUS_UP) {
        FocusFinder.getInstance().findNextFocus(this, findFocus(), direction)
          ?.takeIf { it !== this }?.requestFocus(direction)
      }
    }
    // Bound the row and consume the release: no diagonal escape or double step.
    return true
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    rows.add(this)
  }

  override fun onDetachedFromWindow() {
    rows.remove(this)
    lastTool.clear()
    bar.clear()
    super.onDetachedFromWindow()
  }
}

class SkyPlayToolsManager : ReactViewManager() {
  override fun getName() = "SkyPlayTools"
  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = SkyPlayToolsView(context)

  @ReactProp(name = "navigationEnabled", defaultBoolean = true)
  fun setNavigationEnabled(view: ReactViewGroup, enabled: Boolean) {
    (view as SkyPlayToolsView).navigationEnabled = enabled
  }
}
