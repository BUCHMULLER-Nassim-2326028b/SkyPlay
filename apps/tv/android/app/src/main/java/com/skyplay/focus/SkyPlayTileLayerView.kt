package com.skyplay.focus

import android.graphics.Canvas
import android.view.View
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

/** Fabric keeps mount order; draw the focused branch last without moving children. */
class SkyPlayTileLayerView(context: ThemedReactContext) : ReactViewGroup(context) {
  private var foregroundIndex = -1

  init {
    isFocusable = false
    clipChildren = false
    clipToPadding = false
  }

  private fun focusedBranch(): Int {
    var child: View? = findFocus()
    var tile = false
    while (child != null && child !== this) {
      if (child is SkyPlayFocusView && child.isSelectedTile()) tile = true
      if (child.parent === this) return if (tile) indexOfChild(child) else -1
      child = child.parent as? View
    }
    return -1
  }

  private fun drawingIndex(count: Int, index: Int, selected: Int): Int {
    if (selected !in 0 until count) return index
    return when {
      index == count - 1 -> selected
      index >= selected -> index + 1
      else -> index
    }
  }

  override fun dispatchDraw(canvas: Canvas) {
    foregroundIndex = focusedBranch()
    // ReactViewGroup disables its z-index helper for Fabric during mounting.
    // Re-enable this subclass's paint order; native child indices stay intact.
    isChildrenDrawingOrderEnabled = true
    super.dispatchDraw(canvas)
  }

  override fun getChildDrawingOrder(childCount: Int, index: Int): Int =
    drawingIndex(childCount, index, foregroundIndex)

  override fun getZIndexMappedChildIndex(index: Int): Int =
    drawingIndex(childCount, index, focusedBranch())

  override fun requestChildFocus(child: View, focused: View) {
    super.requestChildFocus(child, focused)
    invalidate()
  }

  override fun clearChildFocus(child: View) {
    super.clearChildFocus(child)
    invalidate()
  }
}

class SkyPlayTileLayerManager : ReactViewManager() {
  override fun getName() = "SkyPlayTileLayer"
  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = SkyPlayTileLayerView(context)
}
