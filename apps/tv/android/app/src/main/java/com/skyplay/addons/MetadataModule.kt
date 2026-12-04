package com.skyplay.addons

import android.content.ContentValues
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.facebook.react.bridge.*
import java.security.KeyStore
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

/** Provider-neutral local metadata settings, SQLite cache and credential configuration. */
class MetadataModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val worker = Executors.newSingleThreadExecutor()
  private val prefs = context.getSharedPreferences("metadata", 0)
  private val database = object : SQLiteOpenHelper(context, "metadata.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {db.execSQL("CREATE TABLE cache (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires INTEGER NOT NULL)")}
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {}
  }
  override fun getName() = "SkyPlayMetadata"
  private fun execute(promise: Promise, action: () -> Any?) {
    worker.execute {try {promise.resolve(action())} catch (error: Exception) {val code = if (error is android.database.SQLException) "METADATA_CACHE_ERROR" else if (error is java.security.GeneralSecurityException) "METADATA_KEYSTORE_ERROR" else "METADATA_ERROR"; promise.reject(code, code)}}
  }
  private fun settings(): JSONObject {
    val value = JSONObject(prefs.getString("settings", "{}")!!)
    val id = value.optString("providerId")
    val valid = try { val store = AddonStore(context); store.enabled(id) && store.manifest(id).optString("category") == "metadata" } catch (_: Exception) {false}
    return value.put("configured", valid && (AddonStore(context).manifest(id).optJSONObject("credentials") == null || MetadataCredentials.configured(context, id, AddonStore(context).manifest(id).getJSONObject("credentials").getString("domain"))))
  }
  @ReactMethod fun settings(promise: Promise) = execute(promise) {settings().toString()}
  @ReactMethod fun saveSettings(raw: String, promise: Promise) = execute(promise) {
    require(raw.length <= 16000)
    val value = JSONObject(raw)
    require(value.keys().asSequence().all {it in setOf("enabled", "mode", "titles", "artwork", "descriptions", "genres", "services", "configured", "providerId")})
    for (field in listOf("enabled", "titles", "artwork", "descriptions", "genres")) require(value.get(field) is Boolean)
    require(value.getString("mode") in listOf("source", "fill", "prefer"))
    val services = value.getJSONObject("services")
    require(services.length() <= 100)
    services.keys().forEach {require(it.length <= 120 && services.getString(it) in listOf("source", "fill", "prefer"))}
    value.remove("configured")
    check(prefs.edit().putString("settings", value.toString()).commit())
    settings().toString()
  }
  @ReactMethod fun setCredential(id: String, raw: String, promise: Promise) = execute(promise) {
    val manifest = AddonStore(context).manifest(id)
    val credential = manifest.getJSONObject("credentials")
    require(credential.getString("type") == "bearer")
    val value = raw.trim().removePrefix("Bearer ")
    require(value.matches(Regex("[A-Za-z0-9._~-]{16,2048}")))
    MetadataCredentials.save(context, id, credential.getString("domain"), value)
    settings().toString()
  }
  @ReactMethod fun forgetToken(id: String, promise: Promise) = execute(promise) {
    MetadataCredentials.forget(context, id); settings().toString()
  }
  @ReactMethod fun cacheGet(key: String, promise: Promise) = execute(promise) {
    require(key.length <= 2048)
    database.readableDatabase.query("cache", arrayOf("value"), "key=? AND expires>?", arrayOf(key, System.currentTimeMillis().toString()), null, null, null).use {if (it.moveToFirst()) it.getString(0) else null}
  }
  @ReactMethod fun cachePut(key: String, value: String, expires: Double, promise: Promise) = execute(promise) {
    require(key.length <= 2048 && value.length <= 50000 && expires.isFinite())
    val db = database.writableDatabase
    val now = System.currentTimeMillis()
    db.delete("cache", "expires<=?", arrayOf(now.toString()))
    db.insertWithOnConflict("cache", null, ContentValues().apply {put("key", key); put("value", value); put("expires", expires.toLong().coerceAtMost(now + 30L * 86400000))}, SQLiteDatabase.CONFLICT_REPLACE)
    db.execSQL("DELETE FROM cache WHERE key IN (SELECT key FROM cache ORDER BY expires DESC LIMIT -1 OFFSET 5000)")
    null
  }
  @ReactMethod fun clearCache(promise: Promise) = execute(promise) {database.writableDatabase.delete("cache", null, null); null}
  override fun invalidate() {worker.shutdownNow(); database.close(); super.invalidate()}
}

/** Credential namespace belongs to one installed extension; host attaches it only to its declared domain. */
internal object MetadataCredentials {
  private fun prefs(context: android.content.Context) = context.getSharedPreferences("metadata-credentials", 0)
  fun configured(context: android.content.Context, id: String, domain: String) = prefs(context).contains(id) && prefs(context).getString("$id-domain", null) == domain
  private fun key(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply {load(null)}
    return (store.getKey("skyplay-metadata", null) as? SecretKey) ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
      init(KeyGenParameterSpec.Builder("skyplay-metadata", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    }.generateKey()
  }
  @Synchronized fun save(context: android.content.Context, id: String, domain: String, value: String) {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply {init(Cipher.ENCRYPT_MODE, key())}
    cipher.updateAAD("$id@$domain".toByteArray(Charsets.UTF_8))
    val encrypted = Base64.encodeToString(cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
    check(prefs(context).edit().putString(id, encrypted).putString("$id-domain", domain).commit())
  }
  @Synchronized fun read(context: android.content.Context, id: String, domain: String): String {
    check(configured(context, id, domain))
    val bytes = Base64.decode(prefs(context).getString(id, ""), Base64.NO_WRAP)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(0, 12)))
    cipher.updateAAD("$id@$domain".toByteArray(Charsets.UTF_8))
    return String(cipher.doFinal(bytes.copyOfRange(12, bytes.size)), Charsets.UTF_8)
  }
  fun forget(context: android.content.Context, id: String) {check(prefs(context).edit().remove(id).remove("$id-domain").commit())}
}
