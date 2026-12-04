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
    fun validate(source: JSONObject, live: Boolean = false) {
      val uri = URI(source.getString("url"))
      require(uri.scheme in (if (live) listOf("http", "https") else listOf("https")) && uri.host != null && uri.rawUserInfo == null)
      require(source.getString("format") in (if (live) listOf("hls", "mpegts") else listOf("hls", "mp4")))
      if (source.has("referer")) { val ref = URI(source.getString("referer")); require(ref.scheme in (if (live) listOf("http", "https") else listOf("https")) && ref.host != null && ref.rawUserInfo == null) }
      require(!source.has("userAgent") || (source.getString("userAgent").length <= 512 && !source.getString("userAgent").contains('\n') && !source.getString("userAgent").contains('\r')))
    }
  }
  private var player: ExoPlayer? = null
  private lateinit var view: PlayerView
  private lateinit var controls: SkyPlayPlaybackControls
  private lateinit var retry: Button
  private lateinit var source: JSONObject
  private var position = 0L
  private var playWhenReady = true
  private var tvSession: JSONObject? = null
  private var channelPanel: TVChannelPanel? = null
  private var streamIndex = 0
  private var httpFactory: DefaultHttpDataSource.Factory? = null
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try { source = JSONObject(intent.getStringExtra("source") ?: "{}"); validate(source, intent.hasExtra("tvSession")) } catch (_: Exception) { finish(); return }
    try {(savedInstanceState?.getString("tvSession") ?: intent.getStringExtra("tvSession"))?.let {tvSession = JSONObject(it); TVPlaybackSession.validate(this, tvSession!!); source = TVPlaybackSession.source(tvSession!!.getJSONObject("channel"))}} catch (_: Exception) {finish(); return}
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
    tvSession?.let {session ->
      channelPanel = TVChannelPanel(this, session.getString("providerId"), session.getJSONObject("channel"), {channel ->
        session.put("channel", channel); streamIndex = 0; source = TVPlaybackSession.source(channel); position = 0; tune()
      }, {if (player?.playerError != null) {retry.visibility = android.view.View.VISIBLE; retry.requestFocus()} else view.requestFocus()})
      root.addView(channelPanel, FrameLayout.LayoutParams((380 * resources.displayMetrics.density).toInt(), -1, Gravity.START))
    }
    root.viewTreeObserver.addOnGlobalLayoutListener { com.skyplay.audio.DefaultSoundGuard.silenceTree(root) }
    setContentView(root)
  }
  override fun onStart() {
    super.onStart()
    if (!::view.isInitialized) return
    val http = DefaultHttpDataSource.Factory().setConnectTimeoutMs(15000).setReadTimeoutMs(30000).setAllowCrossProtocolRedirects(false)
    httpFactory = http
    player = ExoPlayer.Builder(this).setMediaSourceFactory(DefaultMediaSourceFactory(http)).build().also { playback ->
      view.player = playback
      controls.attach(playback)
      playback.setAudioAttributes(androidx.media3.common.AudioAttributes.DEFAULT, true)
      playback.setHandleAudioBecomingNoisy(true)
      playback.addListener(object : Player.Listener { override fun onIsPlayingChanged(isPlaying: Boolean) { if (channelPanel?.visibility != android.view.View.VISIBLE) controls.showControls(); if (isPlaying) tvSession?.let {TVPlaybackSession.remember(this@PlaybackActivity, it.getString("providerId"), it.getJSONObject("channel"))} }
        override fun onPlaybackStateChanged(state: Int) { controls.refresh(); if (state == Player.STATE_ENDED) controls.showControls() }
        override fun onPlayerError(error: PlaybackException) {
        val streams = tvSession?.getJSONObject("channel")?.getJSONArray("streams")
        if (streams != null && streamIndex + 1 < streams.length()) {streamIndex++; source = TVPlaybackSession.source(tvSession!!.getJSONObject("channel"), streamIndex); tune(); return}
        val httpError = generateSequence(error as Throwable) { it.cause }.take(8).filterIsInstance<androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException>().firstOrNull()
        retry.text = if (httpError != null) getString(R.string.playback_http_retry, httpError.responseCode) else getString(R.string.playback_retry)
        retry.visibility = if (channelPanel?.visibility == android.view.View.VISIBLE) android.view.View.GONE else android.view.View.VISIBLE
        if (retry.visibility == android.view.View.VISIBLE) retry.requestFocus()
      } })
    }
    tune()
    controls.showControls()
    controls.focusPrimary()
  }
  private fun tune() {
    val playback = player ?: return
    try {
      tvSession?.let {require(AddonStore(this).enabled(it.getString("providerId")))}
      validate(source, tvSession != null); retry.visibility = android.view.View.GONE
      val headers = mutableMapOf<String, String>()
      if (source.has("referer")) headers["Referer"] = source.getString("referer")
      if (source.has("userAgent")) headers["User-Agent"] = source.getString("userAgent")
      httpFactory?.setDefaultRequestProperties(headers)
      controls.titles(source.optString("title", source.optString("label")), if (tvSession != null) getString(R.string.player_live) else source.optString("label"))
      playback.setMediaItem(MediaItem.Builder().setUri(source.getString("url")).setMimeType(when (source.getString("format")) {"hls" -> MimeTypes.APPLICATION_M3U8; "mpegts" -> MimeTypes.VIDEO_MP2T; else -> MimeTypes.VIDEO_MP4}).build())
      if (tvSession == null) playback.seekTo(position)
      playback.playWhenReady = if (tvSession != null) true else playWhenReady; playback.prepare()
    } catch (_: Exception) {retry.visibility = android.view.View.VISIBLE; retry.requestFocus()}
  }
  override fun onSaveInstanceState(outState: Bundle) {
    outState.putLong("position", player?.currentPosition ?: position)
    outState.putBoolean("playing", player?.playWhenReady ?: playWhenReady)
    tvSession?.let {outState.putString("tvSession", it.toString())}
    super.onSaveInstanceState(outState)
  }
  override fun onStop() {
    player?.let { position = it.currentPosition; playWhenReady = it.playWhenReady; it.release() }
    if (::controls.isInitialized) controls.attach(null)
    if (::view.isInitialized) view.player = null
    player = null; super.onStop()
    channelPanel?.release()
  }
  override fun dispatchKeyEvent(event: android.view.KeyEvent): Boolean {
    if (event.keyCode == android.view.KeyEvent.KEYCODE_BACK) {
      if (channelPanel?.handleKey(event) == true) return true
      if (event.action == android.view.KeyEvent.ACTION_DOWN && event.repeatCount == 0) finish()
      return true
    }
    channelPanel?.let {panel ->
      if (panel.handleKey(event)) return true
      // OK belongs to the focused channel/header button while the panel is open.
      // Hidden VOD controls must not consume it and steal native focus.
      if (panel.visibility == android.view.View.VISIBLE) return super.dispatchKeyEvent(event)
      if (panel.visibility != android.view.View.VISIBLE && event.keyCode in listOf(android.view.KeyEvent.KEYCODE_DPAD_UP, android.view.KeyEvent.KEYCODE_DPAD_DOWN)) {
        if (event.action == android.view.KeyEvent.ACTION_DOWN && event.repeatCount == 0) {controls.hideControls(); retry.visibility = android.view.View.GONE; panel.open()}
        return true
      }
    }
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
