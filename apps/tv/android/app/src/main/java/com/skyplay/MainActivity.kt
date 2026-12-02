package com.skyplay

import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.ViewTreeObserver
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.skyplay.focus.SkyPlayFocusView
import com.skyplay.navigation.SkyPlayCategoryBarView
import com.skyplay.navigation.SkyPlaySearchInputView

class MainActivity : ReactActivity() {
  private val focusHighlightGuard = ViewTreeObserver.OnGlobalFocusChangeListener { previous, focused ->
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focused?.defaultFocusHighlightEnabled = false
    }
    SkyPlayFocusView.onNativeFocusChanged(previous, focused)
    SkyPlayCategoryBarView.onNativeFocusChanged(previous, focused)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.decorView.viewTreeObserver.addOnGlobalFocusChangeListener(focusHighlightGuard)
  }

  override fun onDestroy() {
    val observer = window.decorView.viewTreeObserver
    if (observer.isAlive) observer.removeOnGlobalFocusChangeListener(focusHighlightGuard)
    super.onDestroy()
  }

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.keyCode == KeyEvent.KEYCODE_MENU) {
      if (event.action == KeyEvent.ACTION_UP) {
        (application as MainApplication).reactHost.currentReactContext
          ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          ?.emit("skyplayToggleNavigation", null)
      }
      return true
    }
    if (SkyPlaySearchInputView.dispatch(event, window.decorView)) return true
    return super.dispatchKeyEvent(event)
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
