package com.skyplay.addons

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.widget.*
import android.app.AlertDialog
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.TrackSelectionOverride
import com.skyplay.R

/** Native TV controls; ExoPlayer owns decoding, tracks and playback state. */
@androidx.media3.common.util.UnstableApi
class SkyPlayPlaybackControls(context: Context, title: String, subtitle: String) : FrameLayout(context) {
  private val handler = Handler(Looper.getMainLooper())
  private val accent = context.getColor(R.color.playback_accent)
  private val light = Typeface.createFromAsset(context.assets, "fonts/Jost-Light.ttf")
  private val regular = Typeface.createFromAsset(context.assets, "fonts/Jost-Regular.ttf")
  private var playback: Player? = null
  private var dragging = false
  private var dialogOpen = false
  private val positionText = text(16f)
  private val durationText = text(16f)
  private val progress = SeekBar(context).apply { max = 10000; progressTintList = android.content.res.ColorStateList.valueOf(accent); thumbTintList = android.content.res.ColorStateList.valueOf(accent); isSoundEffectsEnabled = false }
  private val pause = button(R.string.player_pause) { playback?.let { if (it.playbackState == Player.STATE_ENDED) {it.seekTo(0); it.play()} else if (it.isPlaying) it.pause() else it.play() }; refresh(); showControls() }
  private val audio = button(R.string.player_audio) { tracks(C.TRACK_TYPE_AUDIO) }
  private val subtitles = button(R.string.player_subtitles) { tracks(C.TRACK_TYPE_TEXT) }
  private val speed = button(R.string.player_speed) {
    val rates = floatArrayOf(0.75f, 1f, 1.25f, 1.5f, 2f)
    dialogOpen = true
    AlertDialog.Builder(context).setTitle(R.string.player_speed).setSingleChoiceItems(rates.map { "${it}x" }.toTypedArray(), rates.indexOf(playback?.playbackParameters?.speed ?: 1f)) { dialog, index -> playback?.setPlaybackSpeed(rates[index]); dialog.dismiss() }.setOnDismissListener {dialogOpen = false; showControls()}.show()
  }
  private val hide = Runnable { if (playback?.isPlaying == true && !dragging && !dialogOpen) hideControls() }
  private val tick = object : Runnable { override fun run() { if (visibility != VISIBLE) return; refresh(); handler.postDelayed(this, 500) } }
  init {
    isSoundEffectsEnabled = false
    background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(Color.TRANSPARENT, context.getColor(R.color.playback_scrim)))
    val heading = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(40), dp(28), dp(40), 0) }
    heading.addView(text(30f).apply {text = title; typeface = light; maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END})
    heading.addView(text(15f).apply {text = subtitle; alpha = 0.75f})
    addView(heading, LayoutParams(-1, -2, Gravity.TOP))
    val panel = LinearLayout(context).apply {orientation = LinearLayout.VERTICAL; setPadding(dp(40), dp(20), dp(40), dp(28))}
    val timeline = LinearLayout(context).apply {gravity = Gravity.CENTER_VERTICAL}
    timeline.addView(positionText, LinearLayout.LayoutParams(dp(78), -2))
    timeline.addView(progress, LinearLayout.LayoutParams(0, dp(40), 1f))
    timeline.addView(durationText, LinearLayout.LayoutParams(dp(78), -2))
    panel.addView(timeline)
    val commands = LinearLayout(context).apply {gravity = Gravity.CENTER_VERTICAL}
    commands.addView(button(R.string.player_back) {(context as android.app.Activity).finish()})
    commands.addView(button(R.string.player_rewind) { seek(-10000) })
    commands.addView(pause)
    commands.addView(button(R.string.player_forward) { seek(10000) })
    commands.addView(audio); commands.addView(subtitles); commands.addView(speed)
    panel.addView(commands)
    addView(panel, LayoutParams(-1, -2, Gravity.BOTTOM))
    progress.contentDescription = context.getString(R.string.player_progress)
    progress.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
      override fun onStartTrackingTouch(bar: SeekBar) {dragging = true; handler.removeCallbacks(hide)}
      override fun onStopTrackingTouch(bar: SeekBar) {dragging = false; showControls()}
      override fun onProgressChanged(bar: SeekBar, value: Int, user: Boolean) {if (user) playback?.let {if (it.isCurrentMediaItemSeekable && it.duration > 0) it.seekTo(it.duration * value / 10000)}; if (user) showControls()}
    })
    progress.setOnFocusChangeListener { _, focused -> if (focused) showControls() }
  }
  fun attach(player: Player?) {playback = player; if (player != null) {refresh(); showControls()} else handler.removeCallbacksAndMessages(null)}
  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
  private fun text(size: Float) = TextView(context).apply {setTextColor(Color.WHITE); textSize = size; typeface = regular; isSoundEffectsEnabled = false}
  private fun button(label: Int, action: () -> Unit) = Button(context).apply {
    text = context.getString(label); typeface = regular; textSize = 15f; isAllCaps = false; setTextColor(Color.WHITE); isSoundEffectsEnabled = false
    minWidth = 0; minimumWidth = 0; minimumHeight = dp(44); setPadding(dp(12), 0, dp(12), 0)
    background = GradientDrawable().apply {setColor(Color.TRANSPARENT)}
    setOnFocusChangeListener { _, focused -> background = GradientDrawable().apply {setColor(if (focused) accent else Color.TRANSPARENT)}; if (focused) showControls() }
    setOnClickListener {action()}
  }
  fun showControls() {visibility = VISIBLE; handler.removeCallbacks(hide); handler.postDelayed(hide, 5000); handler.removeCallbacks(tick); handler.post(tick)}
  fun hideControls() {visibility = GONE; handler.removeCallbacks(tick); handler.removeCallbacks(hide)}
  private fun seek(delta: Long) {playback?.let {if (it.isCurrentMediaItemSeekable && it.duration > 0) it.seekTo((it.currentPosition + delta).coerceIn(0, it.duration))}; showControls()}
  fun handleKey(event: KeyEvent): Boolean {
    if (event.keyCode == KeyEvent.KEYCODE_BACK) {if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {if (visibility == VISIBLE) hideControls() else (context as android.app.Activity).finish()}; return true}
    if (event.keyCode in listOf(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE)) {
      if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {if (event.keyCode == KeyEvent.KEYCODE_MEDIA_PLAY) playback?.play() else if (event.keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE) playback?.pause() else pause.performClick(); showControls()}; return true
    }
    if (event.keyCode == KeyEvent.KEYCODE_DPAD_LEFT || event.keyCode == KeyEvent.KEYCODE_DPAD_RIGHT) {
      if (visibility != VISIBLE || progress.hasFocus()) {if (event.action == KeyEvent.ACTION_DOWN) {seek(if (event.keyCode == KeyEvent.KEYCODE_DPAD_LEFT) -10000 else 10000); progress.requestFocus()}; return true}
    }
    if (event.keyCode in listOf(KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN) && visibility != VISIBLE) {
      if (event.action == KeyEvent.ACTION_DOWN) {showControls(); pause.requestFocus()}; return true
    }
    if (event.action == KeyEvent.ACTION_DOWN) showControls()
    return false
  }
  fun refresh() {
    val player = playback ?: return
    val duration = player.duration.takeIf {it > 0 && it != C.TIME_UNSET} ?: 0L
    positionText.text = time(player.currentPosition); durationText.text = if (player.isCurrentMediaItemLive) context.getString(R.string.player_live) else if (duration > 0) time(duration) else context.getString(R.string.player_unknown_duration)
    progress.isEnabled = player.isCurrentMediaItemSeekable && duration > 0
    if (!dragging) {progress.progress = if (duration > 0) (player.currentPosition * 10000 / duration).toInt().coerceIn(0, 10000) else 0; progress.secondaryProgress = if (duration > 0) (player.bufferedPosition * 10000 / duration).toInt().coerceIn(0, 10000) else 0}
    pause.setText(if (player.playbackState == Player.STATE_ENDED) R.string.player_replay else if (player.isPlaying) R.string.player_pause else R.string.player_play)
    audio.visibility = if (player.currentTracks.groups.any {it.type == C.TRACK_TYPE_AUDIO}) VISIBLE else GONE
    subtitles.visibility = if (player.currentTracks.groups.any {it.type == C.TRACK_TYPE_TEXT}) VISIBLE else GONE
  }
  private fun tracks(type: Int) {
    val player = playback ?: return
    val options = mutableListOf<Pair<Tracks.Group, Int>>()
    player.currentTracks.groups.filter {it.type == type}.forEach {group -> for (index in 0 until group.length) if (group.isTrackSupported(index)) options.add(group to index)}
    if (options.isEmpty()) return
    val labels = options.map {(group, index) -> val format = group.getTrackFormat(index); listOfNotNull(format.label, format.language).distinct().joinToString(" / ").ifBlank {context.getString(R.string.player_track, index + 1)}}.toMutableList()
    val offset = if (type == C.TRACK_TYPE_TEXT) 1 else 0
    if (offset == 1) labels.add(0, context.getString(R.string.player_subtitles_off))
    val selected = if (type == C.TRACK_TYPE_TEXT && player.trackSelectionParameters.disabledTrackTypes.contains(type)) 0 else options.indexOfFirst {(group, index) -> group.isTrackSelected(index)}.let {if (it >= 0) it + offset else -1}
    dialogOpen = true
    AlertDialog.Builder(context).setTitle(if (type == C.TRACK_TYPE_TEXT) R.string.player_subtitles else R.string.player_audio).setSingleChoiceItems(labels.toTypedArray(), selected) {dialog, choice ->
      val builder = player.trackSelectionParameters.buildUpon().clearOverridesOfType(type).setTrackTypeDisabled(type, offset == 1 && choice == 0)
      if (choice >= offset) {val (group, index) = options[choice - offset]; builder.setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, listOf(index)))}
      player.trackSelectionParameters = builder.build(); dialog.dismiss()
    }.setOnDismissListener {dialogOpen = false; showControls()}.show()
  }
  private fun time(value: Long): String {val seconds = value.coerceAtLeast(0) / 1000; return if (seconds >= 3600) "%d:%02d:%02d".format(seconds / 3600, seconds / 60 % 60, seconds % 60) else "%d:%02d".format(seconds / 60, seconds % 60)}
  override fun onDetachedFromWindow() {handler.removeCallbacksAndMessages(null); super.onDetachedFromWindow()}
}
