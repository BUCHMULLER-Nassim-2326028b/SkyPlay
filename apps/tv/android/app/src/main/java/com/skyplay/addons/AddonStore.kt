package com.skyplay.addons

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.net.URI
import java.net.HttpURLConnection
import java.security.MessageDigest
import java.util.UUID
import java.util.zip.ZipInputStream
class AddonHttpException(val status: Int) : RuntimeException("HTTP_$status")

/** Private installation storage. User state lives separately and survives updates/removal. */
class AddonStore(private val context: Context) {
  private val root = File(context.filesDir, "addons-v1").apply { mkdirs() }
  private val state = File(context.filesDir, "addons-v1-state").apply { mkdirs() }
  fun directory(id: String): File {
    require(id.matches(Regex("[a-z][a-z0-9]*(\\.[a-z][a-z0-9-]*){2,}")))
    return File(root, id).also { require(it.canonicalFile.parentFile == root.canonicalFile) }
  }
  fun manifest(id: String): JSONObject = validate(JSONObject(File(directory(id), "manifest.json").readText()))
  private fun marker(id: String): File { directory(id); return File(state, id) }
  fun enabled(id: String) = marker(id).isFile
  fun setEnabled(id: String, enabled: Boolean) { manifest(id); if (enabled) marker(id).writeText("1") else marker(id).delete() }
  fun list(): String = org.json.JSONArray(root.listFiles()?.filter { it.isDirectory && !it.name.startsWith(".") }?.mapNotNull {
    try { manifest(it.name).put("enabled", enabled(it.name)) } catch (_: Exception) { null }
  } ?: emptyList<JSONObject>()).toString()
  private fun validate(value: JSONObject): JSONObject {
    directory(value.getString("id"))
    require(value.getInt("apiVersion") == 1)
    require(!value.has("catalogQuery") || value.get("catalogQuery") is Boolean)
    require(value.getString("version").matches(Regex("[0-9]+\\.[0-9]+\\.[0-9]+")))
    require(value.getString("name").length in 1..80)
    require(value.getString("license").length in 1..100)
    require(value.optString("category", "video") in setOf("video", "live-tv", "metadata", "tools"))
    val domains = value.getJSONArray("domains")
    require(domains.length() <= 30)
    for (i in 0 until domains.length()) require(domains.getString(i).matches(Regex("(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}")))
    require(!value.has("dependencies") || value.getJSONArray("dependencies").length() == 0) // SDK v1 only.
    return value
  }
  @Synchronized fun install(input: InputStream, expectedId: String? = null, expectedVersion: String? = null): String {
    val staging = File(root, ".stage-${UUID.randomUUID()}").apply { mkdirs() }
    try {
      var total = 0; var count = 0
      val names = mutableSetOf<String>()
      ZipInputStream(input).use { zip ->
        while (true) {
          val entry = zip.nextEntry ?: break
          require(++count <= 128)
          val name = entry.name
          require(!name.startsWith("/") && !name.contains("\\") && name.split('/').none { it == ".." || it == "." })
          require(names.add(name))
          val target = File(staging, name)
          require(target.canonicalPath.startsWith(staging.canonicalPath + File.separator))
          if (entry.isDirectory) { target.mkdirs(); continue }
          require(name == "manifest.json" || name == "index.js" || name == "LICENSE" || name.startsWith("resources/"))
          target.parentFile?.mkdirs()
          target.outputStream().use { output ->
            val buffer = ByteArray(8192); var fileSize = 0
            while (true) {
              val bytes = zip.read(buffer); if (bytes < 0) break
              fileSize += bytes; total += bytes
              require(fileSize <= 512_000 && total <= 2_000_000)
              output.write(buffer, 0, bytes)
            }
          }
        }
      }
      val metadata = validate(JSONObject(File(staging, "manifest.json").readText()))
      require(expectedId == null || metadata.getString("id") == expectedId)
      require(expectedVersion == null || metadata.getString("version") == expectedVersion)
      require(File(staging, "index.js").isFile && File(staging, "LICENSE").isFile)
      val id = metadata.getString("id"); val destination = directory(id)
      marker(id).delete()
      val backup = File(root, ".backup-${UUID.randomUUID()}")
      if (destination.exists()) require(destination.renameTo(backup))
      if (!staging.renameTo(destination)) { backup.renameTo(destination); error("Install failed") }
      backup.deleteRecursively()
      marker(id).delete() // Every new package version requires activation.
      return metadata.toString()
    } finally { staging.deleteRecursively() }
  }
  fun remove(id: String) { marker(id).delete(); directory(id).deleteRecursively() }
  fun download(url: String, hash: String, id: String, version: String): String {
    require(hash.matches(Regex("[a-fA-F0-9]{64}")))
    val bytes = http(url, listOf(URI(url).host), 2_000_000)
    val actual = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
    require(actual.equals(hash, true))
    return install(bytes.inputStream(), id, version)
  }
  companion object {
    fun http(url: String, domains: List<String>, limit: Int = 2_000_000, referer: String? = null, cookies: java.net.CookieManager? = null, connectMs: Int = 4000, readMs: Int = 4000, cancelled: () -> Boolean = { false }, connected: (HttpURLConnection) -> Unit = {}): ByteArray {
      val uri = URI(url)
      require(uri.scheme == "https" && uri.rawUserInfo == null && (uri.port == -1 || uri.port == 443) && domains.contains(uri.host))
      val addresses = java.net.InetAddress.getAllByName(uri.host)
      require(addresses.none { it.isAnyLocalAddress || it.isLoopbackAddress || it.isLinkLocalAddress || it.isSiteLocalAddress || it.isMulticastAddress })
      val connection = uri.toURL().openConnection() as HttpURLConnection
      connection.instanceFollowRedirects = false
      connection.connectTimeout = connectMs; connection.readTimeout = readMs
      connected(connection)
      check(!cancelled())
      cookies?.get(uri, emptyMap())?.forEach { (key, values) -> connection.setRequestProperty(key, values.joinToString("; ")) }
      if (referer != null) {
        val ref = URI(referer)
        require(ref.scheme == "https" && ref.rawUserInfo == null && domains.contains(ref.host))
        connection.setRequestProperty("Referer", referer)
      }
      try {
        val status = connection.responseCode
        cookies?.put(uri, connection.headerFields)
        if (status != 200) throw AddonHttpException(status)
        return connection.inputStream.use { input ->
          val output = java.io.ByteArrayOutputStream(); val buffer = ByteArray(8192)
          while (true) { check(!cancelled()); val n = input.read(buffer); if (n < 0) break; require(output.size() + n <= limit); output.write(buffer, 0, n) }
          output.toByteArray()
        }
      } finally { connection.disconnect() }
    }
  }
}
