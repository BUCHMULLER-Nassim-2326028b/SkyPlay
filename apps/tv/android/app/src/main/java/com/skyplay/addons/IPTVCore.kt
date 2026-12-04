package com.skyplay.addons

import android.content.Context
import org.json.JSONObject

/** Packaged application engine, not installable code or an extension registry entry. */
internal object IPTVCore {
  const val ID = "org.skyplay.iptv"
  fun manifest(context: Context): JSONObject = JSONObject(context.assets.open("iptv/manifest.json").bufferedReader().use {it.readText()})
  fun code(context: Context): String = context.assets.open("iptv/index.js").bufferedReader().use {it.readText()}
}
