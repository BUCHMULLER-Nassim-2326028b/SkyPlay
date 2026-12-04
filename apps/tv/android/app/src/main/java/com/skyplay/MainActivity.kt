package com.skyplay

import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.view.View
import android.view.ViewTreeObserver
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.skyplay.focus.SkyPlayFocusView
import com.skyplay.navigation.SkyPlayCategoryBarView
import com.skyplay.navigation.SkyPlayToolsView
import com.skyplay.navigation.SkyPlaySearchInputView
import com.skyplay.audio.InterfaceAudio
import com.skyplay.audio.DefaultSoundGuard
import java.lang.ref.WeakReference

class MainActivity : ReactActivity() {
  private var navigationDirection = 0
  private var navigationOrigin = WeakReference<View>(null)
  private var navigationStartedAt = 0L
  private val focusHighlightGuard = ViewTreeObserver.OnGlobalFocusChangeListener { previous, focused ->
    DefaultSoundGuard.silencePath(focused)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focused?.defaultFocusHighlightEnabled = false
    }
    SkyPlayFocusView.onNativeFocusChanged(previous, focused)
    SkyPlayCategoryBarView.onNativeFocusChanged(previous, focused)
    // Focus can settle after dispatchKeyEvent returns (Fabric/native rail).
    // Read the actual focus event rather than polling currentFocus twice.
    val direction = navigationDirection
    if (direction != 0 && focused != null && previous === navigationOrigin.get() && focused !== previous) {
      navigationDirection = 0
      if (SystemClock.uptimeMillis() - navigationStartedAt < 500L) {
        val horizontal = direction == View.FOCUS_LEFT || direction == View.FOCUS_RIGHT
        val previousGroup = railGroup(previous)
        val nextGroup = railGroup(focused)
        val cue = if (horizontal && previousGroup != null && nextGroup != null && previousGroup != nextGroup) {
          if (direction == View.FOCUS_RIGHT) "page-right" else "page-left"
        } else "move"
        InterfaceAudio.play(cue)
      }
    }
  }
  private val defaultSoundLayoutGuard = ViewTreeObserver.OnGlobalLayoutListener {
    DefaultSoundGuard.silenceTree(window.decorView)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    DefaultSoundGuard.silenceTree(window.decorView)
    InterfaceAudio.initialize(applicationContext)
    window.decorView.viewTreeObserver.addOnGlobalFocusChangeListener(focusHighlightGuard)
    window.decorView.viewTreeObserver.addOnGlobalLayoutListener(defaultSoundLayoutGuard)
  }

  override fun onDestroy() {
    InterfaceAudio.release()
    val observer = window.decorView.viewTreeObserver
    if (observer.isAlive) {
      observer.removeOnGlobalFocusChangeListener(focusHighlightGuard)
      observer.removeOnGlobalLayoutListener(defaultSoundLayoutGuard)
    }
    super.onDestroy()
  }

  override fun onResume() {
    super.onResume()
    DefaultSoundGuard.silenceTree(window.decorView)
    InterfaceAudio.resume()
  }
  override fun onPause() { navigationDirection = 0; InterfaceAudio.pause(); super.onPause() }

  private fun railGroup(view: View?): String? {
    var candidate = view
    while (candidate != null) {
      val id = candidate.getTag(com.facebook.react.R.id.view_tag_native_id) as? String
      if (id?.startsWith("skyplay-rail-group-") == true) return id
      candidate = candidate.parent as? View
    }
    return null
  }

  private fun isInsideCategoryBar(view: View): Boolean {
    var candidate: View? = view
    while (candidate != null) {
      if (candidate.getTag(com.facebook.react.R.id.view_tag_native_id) == "skyplay-category-bar") {
        return true
      }
      candidate = candidate.parent as? View
    }
    return false
  }

  private fun isInsideTools(view: View): Boolean {
    var candidate: View? = view
    while (candidate != null) {
      if (candidate is SkyPlayToolsView) return true
      candidate = candidate.parent as? View
    }
    return false
  }

  private fun scheduleFocusFallback(origin: View, direction: Int) {
    val startedAt = navigationStartedAt
    window.decorView.post {
      if (navigationOrigin.get() !== origin ||
        navigationDirection != direction ||
        navigationStartedAt != startedAt ||
        currentFocus !== origin ||
        !origin.isAttachedToWindow
      ) {
        return@post
      }
      if (isInsideCategoryBar(origin) || isInsideTools(origin)) return@post

      origin.focusSearch(direction)
        ?.takeIf {
          it !== origin &&
            it.isAttachedToWindow &&
            it.isShown &&
            it.isEnabled &&
            it.isFocusable
        }
        ?.requestFocus(direction)
    }
  }

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.action == KeyEvent.ACTION_DOWN) navigationDirection = 0
    DefaultSoundGuard.silencePath(currentFocus ?: window.decorView)
    if (event.keyCode == KeyEvent.KEYCODE_MENU) {
      if (event.action == KeyEvent.ACTION_UP) {
        (application as MainApplication).reactHost.currentReactContext
          ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          ?.emit("skyplayToggleNavigation", null)
      }
      return true
    }
    if (SkyPlaySearchInputView.dispatch(event, window.decorView)) return true
    val direction = when (event.keyCode) {
      KeyEvent.KEYCODE_DPAD_LEFT -> View.FOCUS_LEFT
      KeyEvent.KEYCODE_DPAD_RIGHT -> View.FOCUS_RIGHT
      KeyEvent.KEYCODE_DPAD_UP -> View.FOCUS_UP
      KeyEvent.KEYCODE_DPAD_DOWN -> View.FOCUS_DOWN
      else -> 0
    }
    val directional = direction != 0 && event.action == KeyEvent.ACTION_DOWN
    val previousFocus = if (directional) currentFocus else null
    if (directional && previousFocus != null) {
      navigationOrigin = WeakReference(previousFocus)
      navigationDirection = direction
      navigationStartedAt = SystemClock.uptimeMillis()
    }
    val handled = super.dispatchKeyEvent(event)
    if (directional && previousFocus != null) {
      // React Native may consume a D-pad key without transferring focus.
      scheduleFocusFallback(previousFocus, direction)
    }
    // Category changes retain focus on their native bar and play their own cue.
    if (previousFocus is SkyPlayCategoryBarView && previousFocus === currentFocus &&
        (direction == View.FOCUS_LEFT || direction == View.FOCUS_RIGHT)) navigationDirection = 0
    // Consume releases and blocked edges too: ViewRoot must not retry the arrow.
    return handled || direction != 0
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "SkyPlay"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
