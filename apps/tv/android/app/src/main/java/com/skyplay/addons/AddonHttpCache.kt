package com.skyplay.addons

import android.content.Context
import android.util.AtomicFile
import java.io.File
import java.security.MessageDigest

/** Bounded HTTP data cache, namespaced by package version and URL. No credentials. */
internal class AddonHttpCache(context: Context, id: String, version: String, private val encrypted: Boolean = false) {
  private val root = File(context.cacheDir, if (encrypted) "addon-http-private-v1" else "addon-http-v1").apply { mkdirs() }
  private val prefix = "$id:$version:"
  fun file(url: String): File {
    val key = MessageDigest.getInstance("SHA-256").digest((prefix + url).toByteArray()).joinToString("") { "%02x".format(it) }
    return File(root, key)
  }
  fun read(url: String, seconds: Long): ByteArray? {
    val file = file(url)
    return if (file.isFile && System.currentTimeMillis() - file.lastModified() in 0..seconds * 1000 && file.length() <= 16_000_028) {try {val bytes = file.readBytes(); if (encrypted) PrivateData.decode(bytes, prefix) else bytes} catch (_: Exception) {null}} else null
  }
  fun put(url: String, bytes: ByteArray) {
    val target = AtomicFile(file(url)); val output = target.startWrite()
    try { output.write(if (encrypted) PrivateData.encode(bytes, prefix) else bytes); target.finishWrite(output) } catch (error: Exception) { target.failWrite(output); throw error }
    var size = root.listFiles()?.sumOf { it.length() } ?: 0L
    root.listFiles()?.filter { it.isFile }?.sortedBy { it.lastModified() }?.forEach { old ->
      if (size > 64_000_000 && old != file(url)) {val length = old.length(); if (old.delete()) size -= length}
    }
  }
}
