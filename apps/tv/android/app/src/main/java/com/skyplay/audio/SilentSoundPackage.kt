package com.skyplay.audio

import com.facebook.fbreact.specs.NativeSoundManagerSpec
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

/** Suppress React Native's direct AudioManager click, including future controls. */
@ReactModule(name = "SoundManager", canOverrideExistingModule = true)
class SilentSoundManager(context: ReactApplicationContext) : NativeSoundManagerSpec(context) {
  override fun playTouchSound() { /* SkyPlay owns interface audio through SoundPool. */ }
  override fun canOverrideExistingModule(): Boolean = true
}

class SilentSoundPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == "SoundManager") SilentSoundManager(reactContext) else null

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider {
    mapOf("SoundManager" to ReactModuleInfo(
      "SoundManager", SilentSoundManager::class.java.name,
      true, false, false, true
    ))
  }
}
