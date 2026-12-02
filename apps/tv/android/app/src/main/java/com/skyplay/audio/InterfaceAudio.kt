package com.skyplay.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.skyplay.R

/** Short, preloaded cues. One stream keeps held navigation from stacking sounds. */
object InterfaceAudio {
  private var pool: SoundPool? = null
  private val samples = mutableMapOf<String, Int>()
  private val ready = mutableSetOf<Int>()
  private var active = false
  private var stream = 0
  private var welcomePlayed = false

  @Synchronized fun initialize(context: Context) {
    if (pool != null) return
    try {
      val player = SoundPool.Builder().setMaxStreams(1).setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
      ).build()
      pool = player
      player.setOnLoadCompleteListener { source, sample, status ->
        synchronized(this) { if (pool === source && status == 0) ready.add(sample) }
      }
      // The deliberately tiny edited move MP3 has too few frames for Android's
      // MP3 extractor. Its PCM copy preserves the exact decoded samples.
      mapOf("welcome" to R.raw.ui_welcome, "move" to R.raw.ui_move_pcm, "tile-select" to R.raw.ui_tile_select,
        // The supplied clip names follow the sliding content, opposite to navigation.
        "page-left" to R.raw.ui_page_right, "page-right" to R.raw.ui_page_left,
        "select" to R.raw.ui_select, "back" to R.raw.ui_back).forEach { (name, resource) ->
        samples[name] = player.load(context.applicationContext, resource, 1)
      }
    } catch (_: RuntimeException) { release() }
  }

  @Synchronized fun play(name: String) {
    if (!active) return
    val player = pool ?: return
    val sample = samples[name]?.takeIf { ready.contains(it) } ?: return
    try {
      if (stream != 0) player.stop(stream)
      stream = player.play(sample, 0.65f, 0.65f, 1, 0, 1f)
    } catch (_: RuntimeException) { /* Audio availability never blocks navigation. */ }
  }

  @Synchronized fun resume() { active = true }
  @Synchronized fun playWelcomeOnce() {
    if (welcomePlayed) return
    welcomePlayed = true
    play("welcome")
  }
  @Synchronized fun pause() {
    active = false
    pool?.autoPause()
  }
  @Synchronized fun release() {
    active = false
    try { pool?.release() } catch (_: RuntimeException) { }
    pool = null
    stream = 0
    welcomePlayed = false
    samples.clear()
    ready.clear()
  }
}

class InterfaceAudioModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "SkyPlayInterfaceAudio"
  @ReactMethod fun play(name: String) { InterfaceAudio.play(name) }
}
