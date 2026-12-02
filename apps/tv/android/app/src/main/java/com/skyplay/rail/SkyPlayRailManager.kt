package com.skyplay.rail

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManager
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.scroll.ReactHorizontalScrollView
import com.facebook.react.views.scroll.ReactHorizontalScrollViewManager
import com.skyplay.focus.SkyPlayFocusManager
import com.skyplay.focus.SkyPlayGradientManager
import com.skyplay.focus.SkyPlayTileLayerManager
import com.skyplay.navigation.SkyPlayCategoryBarManager
import com.skyplay.navigation.SkyPlayToolsManager
import com.skyplay.navigation.SkyPlaySearchInputManager
import com.skyplay.audio.InterfaceAudioModule

class SkyPlayRailManager : ReactHorizontalScrollViewManager() {
  override fun getName() = "SkyPlayRail"
  override fun createViewInstance(context: ThemedReactContext): ReactHorizontalScrollView = SkyPlayRailView(context)
  override fun getCommandsMap(): MutableMap<String, Int> = mutableMapOf("frameTarget" to 99)
  // This legacy-interoperable view has native scroll state, not the built-in
  // Fabric ScrollView shadow-node state expected by the parent manager.
  override fun updateState(scrollView: ReactHorizontalScrollView, props: ReactStylesDiffMap, stateWrapper: StateWrapper): Any? = null

  @Deprecated("Use string command names")
  override fun receiveCommand(scrollView: ReactHorizontalScrollView, commandId: Int, args: ReadableArray?) {
    if (commandId == 99 && args != null && args.size() > 0) {
      (scrollView as SkyPlayRailView).frameTarget(args.getInt(0))
    } else {super.receiveCommand(scrollView, commandId, args)}
  }

  @ReactProp(name = "motionEnabled", defaultBoolean = true)
  fun setMotionEnabled(view: ReactHorizontalScrollView, enabled: Boolean) {
    (view as SkyPlayRailView).setCameraMotionEnabled(enabled)
  }

  override fun receiveCommand(scrollView: ReactHorizontalScrollView, commandId: String, args: ReadableArray?) {
    if (commandId == "frameTarget" && args != null && args.size() > 0) {
      (scrollView as SkyPlayRailView).frameTarget(args.getInt(0))
    } else {
      super.receiveCommand(scrollView, commandId, args)
    }
  }
}

class SkyPlayRailPackage : ReactPackage {
  @Deprecated("Required by ReactPackage")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(InterfaceAudioModule(reactContext), com.skyplay.addons.AddonModule(reactContext))
  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = listOf(SkyPlayRailManager(), SkyPlayFocusManager(), SkyPlayGradientManager(), SkyPlayTileLayerManager(), SkyPlayCategoryBarManager(), SkyPlayToolsManager(), SkyPlaySearchInputManager())
}
