package com.skyplay.focus

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.view.View
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

class SkyPlayGradientView(context: ThemedReactContext) : View(context) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.DITHER_FLAG)
  var gradientColor: Int = Color.BLACK
  var alphaStops = floatArrayOf(1f, 0f)
  var vertical = false
  var reverse = false

  init { isFocusable = false; isSoundEffectsEnabled = false }

  fun updateGradient() {
    if (width <= 0 || height <= 0) return
    val colors = alphaStops.map { opacity ->
      (gradientColor and 0x00ffffff) or ((Color.alpha(gradientColor) * opacity).toInt() shl 24)
    }.toIntArray()
    val endX = if (vertical) 0f else width.toFloat()
    val endY = if (vertical) height.toFloat() else 0f
    paint.shader = LinearGradient(
      if (reverse) endX else 0f, if (reverse) endY else 0f,
      if (reverse) 0f else endX, if (reverse) 0f else endY,
      colors, null, Shader.TileMode.CLAMP
    )
    invalidate()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    updateGradient()
  }
  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), paint)
  }
}

class SkyPlayGradientManager : SimpleViewManager<SkyPlayGradientView>() {
  override fun getName() = "SkyPlayGradient"
  override fun createViewInstance(context: ThemedReactContext) = SkyPlayGradientView(context)
  @ReactProp(name = "color", customType = "Color")
  fun setColor(view: SkyPlayGradientView, color: Int?) { view.gradientColor = color ?: Color.BLACK; view.updateGradient() }
  @ReactProp(name = "alphaStops")
  fun setAlphaStops(view: SkyPlayGradientView, stops: ReadableArray?) {
    if (stops == null || stops.size() !in 2..16) return
    val values = FloatArray(stops.size()) { stops.getDouble(it).toFloat() }
    if (values.any { !it.isFinite() || it !in 0f..1f }) return
    view.alphaStops = values
    view.updateGradient()
  }
  @ReactProp(name = "vertical")
  fun setVertical(view: SkyPlayGradientView, vertical: Boolean) { view.vertical = vertical; view.updateGradient() }
  @ReactProp(name = "reverse")
  fun setReverse(view: SkyPlayGradientView, reverse: Boolean) { view.reverse = reverse; view.updateGradient() }
}
