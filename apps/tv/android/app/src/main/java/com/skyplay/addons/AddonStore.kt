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
  fun manifest(id: String): JSONObject = if (id == IPTVCore.ID) IPTVCore.manifest(context) else validate(JSONObject(File(directory(id), "manifest.json").readText()))
  private fun marker(id: String): File { directory(id); return File(state, id) }
  fun enabled(id: String) = id == IPTVCore.ID || marker(id).isFile
  fun settings(id: String): JSONObject {
    val result = JSONObject()
    val sections = manifest(id).optJSONArray("settings") ?: org.json.JSONArray()
    for (i in 0 until sections.length()) {
      val fields = sections.getJSONObject(i).getJSONArray("fields")
      for (j in 0 until fields.length()) {val field = fields.getJSONObject(j); if (field.getString("type") != "credential") result.put(field.getString("id"), field.get("default"))}
    }
    val file = File(state, "$id.settings.json")
    if (file.isFile) {val saved = JSONObject(file.readText()); saved.keys().forEach {if (result.has(it)) result.put(it, saved.get(it))}}
    return result
  }
  fun saveSettings(id: String, raw: String) {
    synchronized(lifecycleLock) {
    require(raw.length <= 16000)
    val changes = JSONObject(raw)
    val schema = mutableMapOf<String, JSONObject>()
    val sections = manifest(id).optJSONArray("settings") ?: org.json.JSONArray()
    for (i in 0 until sections.length()) {val fields = sections.getJSONObject(i).getJSONArray("fields"); for (j in 0 until fields.length()) {val field = fields.getJSONObject(j); schema[field.getString("id")] = field}}
    val result = settings(id)
    changes.keys().forEach { key ->
      val field = schema[key] ?: error("Unknown setting")
      val value = changes.get(key)
      when (field.getString("type")) {
        "boolean" -> require(value is Boolean)
        "select" -> {val options = field.getJSONArray("options"); require(value is String && (0 until options.length()).any {options.getJSONObject(it).getString("value") == value})}
        else -> error("Secret must use credential storage")
      }
      result.put(key, value)
    }
    val file = android.util.AtomicFile(File(state, "$id.settings.json"))
    val output = file.startWrite()
    try {output.write(result.toString().toByteArray(Charsets.UTF_8)); file.finishWrite(output)} catch (error: Exception) {file.failWrite(output); throw error}
    }
  }
  fun snapshotConfiguration(id: String): String {
    val capability = manifest(id).getJSONObject("catalogueSnapshot")
    val fields = capability.optJSONArray("contentSettings") ?: org.json.JSONArray()
    val values = settings(id); val relevant = JSONObject()
    for (i in 0 until fields.length()) {val key = fields.getString(i); relevant.put(key, values.opt(key))}
    return MessageDigest.getInstance("SHA-256").digest(relevant.toString().toByteArray(Charsets.UTF_8)).joinToString("") {"%02x".format(it)}
  }
  fun configurationRevision(id: String) = MessageDigest.getInstance("SHA-256").digest(settings(id).toString().toByteArray(Charsets.UTF_8)).joinToString("") {"%02x".format(it)}
  fun setEnabled(id: String, enabled: Boolean) { synchronized(lifecycleLock) { manifest(id); if (enabled) marker(id).writeText("1") else marker(id).delete() } }
  fun list(): String = org.json.JSONArray(root.listFiles()?.filter { it.isDirectory && !it.name.startsWith(".") }?.mapNotNull {
    try { manifest(it.name).put("enabled", enabled(it.name)).put("configurationRevision", configurationRevision(it.name)) } catch (_: Exception) { null }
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
    value.optJSONObject("credentials")?.let { credential ->
      require(credential.getString("type") == "bearer")
      require((0 until domains.length()).any {domains.getString(it) == credential.getString("domain")})
    }
    for (i in 0 until domains.length()) require(domains.getString(i).matches(Regex("(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}")))
    value.optJSONArray("settings")?.let { sections ->
      require(sections.length() <= 8)
      val ids = mutableSetOf<String>()
      var credentialCount = 0
      for (i in 0 until sections.length()) {
        val section = sections.getJSONObject(i)
        require(section.getString("id").matches(Regex("[a-z][a-z0-9_-]{0,39}")) && section.getString("title").length in 1..100)
        val fields = section.getJSONArray("fields"); require(fields.length() <= 20)
        for (j in 0 until fields.length()) {
          val field = fields.getJSONObject(j); val key = field.getString("id")
          require(key.matches(Regex("[a-z][a-z0-9_-]{0,39}")) && ids.add(key) && field.getString("label").length in 1..100 && field.optString("description").length <= 400)
          when (field.getString("type")) {
            "boolean" -> require(field.get("default") is Boolean)
            "select" -> {val options = field.getJSONArray("options"); require(options.length() in 1..20); val values = mutableSetOf<String>(); for (n in 0 until options.length()) {val option = options.getJSONObject(n); require(option.getString("value").length in 1..80 && option.getString("label").length in 1..100 && values.add(option.getString("value")))}; require(values.contains(field.getString("default")))}
            "credential" -> {credentialCount++; require(credentialCount <= 1 && value.optJSONObject("credentials")?.optString("type") == "bearer")}
            else -> error("Unknown setting type")
          }
        }
      }
    }
    value.optJSONObject("catalogueSnapshot")?.let {capability ->
      require(value.optString("category", "video") == "video")
      require(capability.optInt("defaultHours", 24) in 1..720)
      val refresh = capability.getString("refreshSetting")
      require(refresh.matches(Regex("[a-z][a-z0-9_-]{0,39}")))
      val sections = value.optJSONArray("settings") ?: org.json.JSONArray()
      val declared = mutableMapOf<String, JSONObject>()
      for (i in 0 until sections.length()) {val fields = sections.getJSONObject(i).getJSONArray("fields"); for (n in 0 until fields.length()) {val field = fields.getJSONObject(n); declared[field.getString("id")] = field}}
      val frequency = declared[refresh] ?: error("Missing snapshot frequency")
      require(frequency.getString("type") == "select")
      val options = frequency.getJSONArray("options")
      for (i in 0 until options.length()) {val hours = options.getJSONObject(i).getString("value").toLong(); require(hours == 0L || hours in 1..720)}
      val fields = capability.optJSONArray("contentSettings") ?: org.json.JSONArray()
      require(fields.length() <= 20)
      for (i in 0 until fields.length()) require(declared[fields.getString(i)]?.getString("type") in listOf("boolean", "select") && fields.getString(i) != refresh)
      val sorts = capability.optJSONArray("sorts") ?: org.json.JSONArray().put("ajout").put("titre")
      require(sorts.length() in 1..4)
      for (i in 0 until sorts.length()) require(sorts.getString(i) in listOf("ajout", "titre", "recent", "ancien"))
    }
    require(!value.has("dependencies") || value.getJSONArray("dependencies").length() == 0) // SDK v1 only.
    return value
  }
  @Synchronized fun install(input: InputStream, expectedId: String? = null, expectedVersion: String? = null): String {
    synchronized(lifecycleLock) {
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
  }
  fun remove(id: String) { synchronized(lifecycleLock) {marker(id).delete(); directory(id).deleteRecursively()} }
  fun download(url: String, hash: String, id: String, version: String): String {
    require(hash.matches(Regex("[a-fA-F0-9]{64}")))
    val bytes = http(url, listOf(URI(url).host), 2_000_000)
    val actual = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
    require(actual.equals(hash, true))
    return install(bytes.inputStream(), id, version)
  }
  companion object {
    val lifecycleLock = Any()
    fun http(url: String, domains: List<String>, limit: Int = 2_000_000, referer: String? = null, cookies: java.net.CookieManager? = null, connectMs: Int = 4000, readMs: Int = 4000, cancelled: () -> Boolean = { false }, connected: (HttpURLConnection) -> Unit = {}, privateOrigins: Set<String> = emptySet()): ByteArray {
      val uri = URI(url)
      val personal = privateOrigins.contains(TVSourceStore.origin(uri))
      require(uri.host != null && uri.rawUserInfo == null && (personal && uri.scheme in listOf("http", "https") || uri.scheme == "https" && (uri.port == -1 || uri.port == 443) && domains.contains(uri.host)))
      val addresses = java.net.InetAddress.getAllByName(uri.host)
      if (!personal) require(addresses.none { it.isAnyLocalAddress || it.isLoopbackAddress || it.isLinkLocalAddress || it.isSiteLocalAddress || it.isMulticastAddress })
      val connection = uri.toURL().openConnection() as HttpURLConnection
      connection.instanceFollowRedirects = false
      connection.connectTimeout = connectMs; connection.readTimeout = readMs
      connected(connection)
      check(!cancelled())
      cookies?.get(uri, emptyMap())?.forEach { (key, values) -> connection.setRequestProperty(key, values.joinToString("; ")) }
      if (referer != null) {
        val ref = URI(referer)
        require(ref.rawUserInfo == null && (privateOrigins.contains(TVSourceStore.origin(ref)) || ref.scheme == "https" && domains.contains(ref.host)))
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
