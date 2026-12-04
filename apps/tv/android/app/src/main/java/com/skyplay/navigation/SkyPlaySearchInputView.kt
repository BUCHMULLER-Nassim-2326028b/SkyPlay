package com.skyplay.navigation

import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.View
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import java.util.Collections
import java.util.WeakHashMap

/** Receives hardware text for the active search without a focused EditText. */
class SkyPlaySearchInputView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  var inputEnabled = false
    set(value) { field = value; if (!value) accent = 0 }
  private var accent = 0
  private val captured = mutableSetOf<Int>()

  companion object {
    private val instances = Collections.newSetFromMap(WeakHashMap<SkyPlaySearchInputView, Boolean>())
    fun dispatch(event: KeyEvent, root: View): Boolean = instances.any {
      it.isAttachedToWindow && it.rootView === root.rootView && it.receive(event)
    }
  }

  init { isFocusable = false }

  private fun emit(kind: String, text: String? = null) {
    val data = Arguments.createMap().apply {
      putString("kind", kind)
      if (text != null) putString("text", text)
    }
    reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("skyplaySearchKey", data)
  }

  private fun receive(event: KeyEvent): Boolean {
    if (event.action == KeyEvent.ACTION_UP) return captured.remove(event.keyCode)
    if (!inputEnabled || !isShown || event.action != KeyEvent.ACTION_DOWN) return false
    val paste = ((event.isCtrlPressed || event.isMetaPressed) && event.keyCode == KeyEvent.KEYCODE_V) ||
      (event.isShiftPressed && event.keyCode == KeyEvent.KEYCODE_INSERT) || event.keyCode == KeyEvent.KEYCODE_PASTE
    if (paste) {
      if (event.repeatCount == 0) {
        val clipboard = reactContext.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
        val clip = clipboard.primaryClip
        val text = if (clip != null && clip.itemCount > 0) clip.getItemAt(0).text?.toString()?.trim() else null
        if (!text.isNullOrEmpty() && text.length <= 2048) {accent = 0; emit("paste", text)}
      }
      captured.add(event.keyCode)
      return true
    }
    if (event.isCtrlPressed || event.isMetaPressed) return false
    if (event.keyCode == KeyEvent.KEYCODE_DEL || event.keyCode == KeyEvent.KEYCODE_FORWARD_DEL) {
      if (accent != 0) accent = 0 else emit("backspace")
      captured.add(event.keyCode)
      return true
    }
    val unicode = event.unicodeChar
    if (unicode == 0) return false
    if ((unicode and KeyCharacterMap.COMBINING_ACCENT) != 0) {
      accent = unicode and KeyCharacterMap.COMBINING_ACCENT_MASK
      captured.add(event.keyCode)
      return true
    }
    if (!Character.isValidCodePoint(unicode) || Character.isISOControl(unicode)) return false
    var text = String(Character.toChars(unicode))
    if (accent != 0) {
      val composed = KeyCharacterMap.getDeadChar(accent, unicode)
      text = if (composed != 0) String(Character.toChars(composed)) else String(Character.toChars(accent)) + text
      accent = 0
    }
    emit("insert", text)
    captured.add(event.keyCode)
    return true
  }

  override fun onAttachedToWindow() { super.onAttachedToWindow(); instances.add(this) }
  override fun onDetachedFromWindow() {
    instances.remove(this); captured.clear(); accent = 0
    super.onDetachedFromWindow()
  }
}

class SkyPlaySearchInputManager : ReactViewManager() {
  override fun getName() = "SkyPlaySearchInput"
  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = SkyPlaySearchInputView(context)
  @ReactProp(name = "inputEnabled", defaultBoolean = false)
  fun setInputEnabled(view: ReactViewGroup, enabled: Boolean) { (view as SkyPlaySearchInputView).inputEnabled = enabled }
}
