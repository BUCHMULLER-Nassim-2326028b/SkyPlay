package com.skyplay.addons

import android.app.Activity
import android.os.Bundle
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.view.Gravity
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView
import com.skyplay.R
import org.json.JSONObject
import java.net.URI

@androidx.media3.common.util.UnstableApi
class PlaybackActivity : Activity() {
  companion object {
    fun validate(source: JSONObject) {
      val uri = URI(source.getString("url"))
      require(uri.scheme == "https" && uri.host != null && uri.rawUserInfo == null)
      require(source.getString("format") in listOf("hls", "mp4"))
      if (source.has("referer")) { val ref = URI(source.getString("referer")); require(ref.scheme == "https" && ref.host != null && ref.rawUserInfo == null) }
    }
  }
  private var player: ExoPlayer? = null
  private lateinit var view: PlayerView
  private lateinit var controls: SkyPlayPlaybackControls
  private lateinit var retry: Button
  private lateinit var source: JSONObject
  private var position = 0L
  private var playWhenReady = true
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try { source = JSONObject(intent.getStringExtra("source") ?: "{}"); validate(source) } catch (_: Exception) { finish(); return }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    position = savedInstanceState?.getLong("position") ?: 0L
    playWhenReady = savedInstanceState?.getBoolean("playing") ?: true
    view = PlayerView(this).apply { setBackgroundColor(android.graphics.Color.BLACK); setShutterBackgroundColor(android.graphics.Color.BLACK); useController = false; isFocusable = true; isSoundEffectsEnabled = false; setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING) }
    retry = Button(this).apply { setText(R.string.playback_retry); visibility = android.view.View.GONE; isSoundEffectsEnabled = false; setOnClickListener { visibility = android.view.View.GONE; player?.prepare(); player?.play() } }
    val root = FrameLayout(this).apply {setBackgroundColor(android.graphics.Color.BLACK)}
    root.addView(view, FrameLayout.LayoutParams(-1, -1))
    controls = SkyPlayPlaybackControls(this, source.optString("title", source.getString("label")), source.getString("label"))
    root.addView(controls, FrameLayout.LayoutParams(-1, -1))
    root.addView(retry, FrameLayout.LayoutParams(-2, -2, Gravity.CENTER))
    root.viewTreeObserver.addOnGlobalLayoutListener { com.skyplay.audio.DefaultSoundGuard.silenceTree(root) }
    setContentView(root)
  }
  override fun onStart() {
    super.onStart()
    if (!::view.isInitialized) return
    val headers = if (source.has("referer")) mapOf("Referer" to source.getString("referer")) else emptyMap()
    val http = DefaultHttpDataSource.Factory().setConnectTimeoutMs(15000).setReadTimeoutMs(30000).setDefaultRequestProperties(headers).setAllowCrossProtocolRedirects(false)
    player = ExoPlayer.Builder(this).setMediaSourceFactory(DefaultMediaSourceFactory(http)).build().also { playback ->
      view.player = playback
      controls.attach(playback)
      playback.setAudioAttributes(androidx.media3.common.AudioAttributes.DEFAULT, true)
      playback.setHandleAudioBecomingNoisy(true)
      playback.addListener(object : Player.Listener { override fun onIsPlayingChanged(isPlaying: Boolean) { controls.showControls() }
        override fun onPlaybackStateChanged(state: Int) { controls.refresh(); if (state == Player.STATE_ENDED) controls.showControls() }
        override fun onPlayerError(error: PlaybackException) {
        val httpError = generateSequence(error as Throwable) { it.cause }.take(8).filterIsInstance<androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException>().firstOrNull()
        retry.text = if (httpError != null) getString(R.string.playback_http_retry, httpError.responseCode) else getString(R.string.playback_retry)
        retry.visibility = android.view.View.VISIBLE; retry.requestFocus()
      } })
      playback.setMediaItem(MediaItem.Builder().setUri(source.getString("url")).setMimeType(if (source.getString("format") == "hls") MimeTypes.APPLICATION_M3U8 else MimeTypes.VIDEO_MP4).build())
      playback.seekTo(position); playback.playWhenReady = playWhenReady; playback.prepare()
    }
    controls.showControls()
    controls.focusPrimary()
  }
  override fun onSaveInstanceState(outState: Bundle) {
    outState.putLong("position", player?.currentPosition ?: position)
    outState.putBoolean("playing", player?.playWhenReady ?: playWhenReady)
    super.onSaveInstanceState(outState)
  }
  override fun onStop() {
    player?.let { position = it.currentPosition; playWhenReady = it.playWhenReady; it.release() }
    if (::controls.isInitialized) controls.attach(null)
    if (::view.isInitialized) view.player = null
    player = null; super.onStop()
  }
  override fun dispatchKeyEvent(event: android.view.KeyEvent): Boolean {
    if (::controls.isInitialized && controls.handleKey(event)) return true
    val direction = when (event.keyCode) {
      android.view.KeyEvent.KEYCODE_DPAD_LEFT -> android.view.View.FOCUS_LEFT
      android.view.KeyEvent.KEYCODE_DPAD_RIGHT -> android.view.View.FOCUS_RIGHT
      android.view.KeyEvent.KEYCODE_DPAD_UP -> android.view.View.FOCUS_UP
      android.view.KeyEvent.KEYCODE_DPAD_DOWN -> android.view.View.FOCUS_DOWN
      else -> 0
    }
    if (direction != 0) {
      if (event.action == android.view.KeyEvent.ACTION_DOWN) currentFocus?.focusSearch(direction)?.requestFocus(direction)
      return true
    }
    return super.dispatchKeyEvent(event)
  }
}
