package com.skyplay.addons

import android.graphics.Color
import android.view.View
import android.view.LayoutInflater
import android.widget.FrameLayout
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import org.json.JSONObject

@androidx.media3.common.util.UnstableApi
class TVLivePreviewView(private val reactContext: ThemedReactContext) :
  FrameLayout(reactContext), LifecycleEventListener {
  private val playerView: PlayerView
  private var sessionRaw: String? = null
  private var active = false
  private var streamIndex = 0
  private var player: ExoPlayer? = null
  private var errorReported = false

  init {
    setBackgroundColor(Color.TRANSPARENT)
    isFocusable = false
    isSoundEffectsEnabled = false
    playerView = (
      LayoutInflater.from(context)
        .inflate(com.skyplay.R.layout.tv_live_preview, this, false) as PlayerView
      ).apply {
        setBackgroundColor(Color.TRANSPARENT)
        setShutterBackgroundColor(Color.TRANSPARENT)
        useController = false
        isFocusable = false
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        isSoundEffectsEnabled = false
        setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
      }
    addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    reactContext.addLifecycleEventListener(this)
  }

  fun setSession(value: String?) {
    if (sessionRaw == value) return
    sessionRaw = value
    streamIndex = 0
    errorReported = false
    releasePlayer()
    startIfReady()
  }

  fun setActive(value: Boolean) {
    if (active == value) return
    active = value
    if (active) startIfReady() else releasePlayer()
  }

  private fun startIfReady() {
    val raw = sessionRaw ?: return
    if (!active || player != null) return
    try {
      val session = JSONObject(raw)
      TVPlaybackSession.validate(context, session)
      val http = DefaultHttpDataSource.Factory()
        .setConnectTimeoutMs(15000)
        .setReadTimeoutMs(30000)
        .setAllowCrossProtocolRedirects(false)
      player = ExoPlayer.Builder(context)
        .setMediaSourceFactory(DefaultMediaSourceFactory(http))
        .build()
        .also { playback ->
          playerView.player = playback
          playback.setAudioAttributes(androidx.media3.common.AudioAttributes.DEFAULT, true)
          playback.setHandleAudioBecomingNoisy(true)
          playback.addListener(object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
              val streams = session.optJSONObject("channel")?.optJSONArray("streams")
              if (streams != null && streamIndex + 1 < streams.length()) {
                streamIndex++
                try {
                  prepare(playback, session, http)
                  return
                } catch (_: Exception) {
                  reportError(session)
                  return
                }
              }
              reportError(session)
            }
          })
          prepare(playback, session, http)
        }
    } catch (_: Exception) {
      releasePlayer()
      reportErrorFromRaw(raw)
    }
  }

  private fun prepare(
    playback: ExoPlayer,
    session: JSONObject,
    http: DefaultHttpDataSource.Factory,
  ) {
    val channel = session.getJSONObject("channel")
    val source = TVPlaybackSession.source(channel, streamIndex)
    PlaybackActivity.validate(source, live = true)
    val headers = mutableMapOf<String, String>()
    if (source.has("referer")) headers["Referer"] = source.getString("referer")
    if (source.has("userAgent")) headers["User-Agent"] = source.getString("userAgent")
    http.setDefaultRequestProperties(headers)
    playback.setMediaItem(
      MediaItem.Builder()
        .setUri(source.getString("url"))
        .setMimeType(
          when (source.getString("format")) {
            "hls" -> MimeTypes.APPLICATION_M3U8
            "mpegts" -> MimeTypes.VIDEO_MP2T
            else -> error("Unsupported live-TV stream")
          },
        )
        .build(),
    )
    playback.playWhenReady = true
    playback.prepare()
  }

  private fun reportError(session: JSONObject) {
    emitError(session.optJSONObject("channel")?.optString("id"))
  }

  private fun reportErrorFromRaw(raw: String) {
    val channelId = try {
      JSONObject(raw).optJSONObject("channel")?.optString("id")
    } catch (_: Exception) {
      null
    }
    emitError(channelId)
  }

  private fun emitError(channelId: String?) {
    if (errorReported) return
    errorReported = true
    val payload = Arguments.createMap()
    if (!channelId.isNullOrBlank()) payload.putString("channelId", channelId)
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("skyplayTVPreviewError", payload)
  }

  private fun releasePlayer() {
    playerView.player = null
    player?.release()
    player = null
  }

  fun dispose() {
    active = false
    releasePlayer()
    reactContext.removeLifecycleEventListener(this)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    startIfReady()
  }

  override fun onDetachedFromWindow() {
    releasePlayer()
    super.onDetachedFromWindow()
  }

  override fun onHostResume() = startIfReady()
  override fun onHostPause() = releasePlayer()
  override fun onHostDestroy() = releasePlayer()
}

@androidx.media3.common.util.UnstableApi
class TVLivePreviewManager : SimpleViewManager<TVLivePreviewView>() {
  override fun getName() = "SkyPlayTVPreview"
  override fun createViewInstance(context: ThemedReactContext) = TVLivePreviewView(context)

  @ReactProp(name = "session")
  fun setSession(view: TVLivePreviewView, value: String?) = view.setSession(value)

  @ReactProp(name = "active", defaultBoolean = false)
  fun setActive(view: TVLivePreviewView, value: Boolean) = view.setActive(value)

  override fun onDropViewInstance(view: TVLivePreviewView) {
    view.dispose()
    super.onDropViewInstance(view)
  }
}
