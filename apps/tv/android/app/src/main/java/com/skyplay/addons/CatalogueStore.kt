package com.skyplay.addons

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer
import java.util.UUID

/** Durable generations. Staging writes cannot change the active reader pointer. */
class CatalogueStore(context: Context) {
  companion object {
    @Volatile private var helper: SQLiteOpenHelper? = null
    private fun database(context: Context): SQLiteDatabase = synchronized(CatalogueStore::class.java) {
      if (helper == null) helper = object : SQLiteOpenHelper(context.applicationContext, "catalogues.db", null, 2) {
        init {setWriteAheadLoggingEnabled(true)}
        override fun onCreate(db: SQLiteDatabase) {
          db.execSQL("CREATE TABLE generations (id TEXT PRIMARY KEY, addon TEXT NOT NULL, version TEXT NOT NULL, config TEXT NOT NULL, created INTEGER NOT NULL, phase TEXT NOT NULL, cursor TEXT, seen TEXT NOT NULL, pages INTEGER NOT NULL DEFAULT 0, facets TEXT NOT NULL DEFAULT '{}', error TEXT)")
          db.execSQL("CREATE TABLE active (addon TEXT PRIMARY KEY, generation TEXT NOT NULL)")
          db.execSQL("CREATE TABLE entries (generation TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL, search TEXT NOT NULL, movie INTEGER NOT NULL, series INTEGER NOT NULL, genres TEXT NOT NULL, types TEXT NOT NULL, languages TEXT NOT NULL, year INTEGER, ordinal INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(generation,id))")
          db.execSQL("CREATE INDEX entries_title ON entries(generation,title,id)")
          db.execSQL("CREATE INDEX entries_order ON entries(generation,ordinal)")
        }
        override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
          if (oldVersion < 2) {
            val columns = db.rawQuery("PRAGMA table_info(generations)", null).use {cursor -> buildSet {while (cursor.moveToNext()) add(cursor.getString(1))}}
            if (!columns.contains("facets")) db.execSQL("ALTER TABLE generations ADD COLUMN facets TEXT NOT NULL DEFAULT '{}'")
            if (!columns.contains("error")) db.execSQL("ALTER TABLE generations ADD COLUMN error TEXT")
          }
        }
      }
      helper!!.writableDatabase
    }
    fun normalized(value: String) = Normalizer.normalize(value, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").lowercase(java.util.Locale.ROOT)
    private fun tokens(array: JSONArray?) = "|" + (0 until (array?.length() ?: 0)).joinToString("|") {normalized(array!!.getString(it)).replace('|', ' ')} + "|"
    private fun like(value: String) = normalized(value).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    fun validateMedia(item: JSONObject) {
      require(item.keys().asSequence().all {it in setOf("id", "title", "type", "mediaTypes", "genres", "sourceTypes", "languages", "year", "description", "posterUrl", "durationMinutes")})
      for (field in listOf("id", "title", "type", "description", "posterUrl")) if (item.has(field)) require(item.get(field) is String)
      require(item.getString("id").length in 1..120 && item.getString("title").length in 1..150)
      require(item.getString("type") in listOf("movie", "series"))
      for ((field, max) in listOf("genres" to 12, "mediaTypes" to 2, "sourceTypes" to 12, "languages" to 12)) {
        val values = item.optJSONArray(field)
        if (field == "genres") require(values != null)
        if (item.has(field)) require(values != null)
        if (values != null) {require(values.length() <= max && (field != "mediaTypes" || values.length() > 0)); for (i in 0 until values.length()) {require(values.get(i) is String && values.getString(i).length in 1..(if (field == "languages") 35 else 50)); if (field == "mediaTypes") require(values.getString(i) in listOf("movie", "series"))}}
      }
      if (item.has("year")) require(item.get("year") is Number && item.getDouble("year") == item.getInt("year").toDouble() && item.getInt("year") in 1888..2200)
      if (item.has("durationMinutes")) require(item.get("durationMinutes") is Number && item.getDouble("durationMinutes") == item.getInt("durationMinutes").toDouble() && item.getInt("durationMinutes") > 0)
      if (item.has("description")) require(item.getString("description").length <= 3000)
      if (item.has("posterUrl")) {val uri = java.net.URI(item.getString("posterUrl")); require(uri.scheme == "https" && uri.host != null && uri.rawUserInfo == null)}
    }
  }
  private val appContext = context.applicationContext
  private val db = database(context)
  fun active(id: String): String? = db.rawQuery("SELECT generation FROM active WHERE addon=?", arrayOf(id)).use {if (it.moveToFirst()) it.getString(0) else null}
  fun generation(id: String): JSONObject? = db.rawQuery("SELECT id,version,config,created,phase,cursor,seen,pages,facets FROM generations WHERE id=?", arrayOf(id)).use {
    if (!it.moveToFirst()) null else JSONObject().put("id", it.getString(0)).put("version", it.getString(1)).put("config", it.getString(2)).put("created", it.getLong(3)).put("phase", it.getString(4)).put("cursor", if (it.isNull(5)) JSONObject.NULL else it.getString(5)).put("seen", JSONArray(it.getString(6))).put("pages", it.getInt(7)).put("facets", JSONObject(it.getString(8)))
  }
  fun count(generation: String) = db.rawQuery("SELECT COUNT(*) FROM entries WHERE generation=?", arrayOf(generation)).use {it.moveToFirst(); it.getInt(0)}
  fun status(id: String): JSONObject {
    val current = active(id)?.let {generation(it)}
    val latest = db.rawQuery("SELECT id,phase,pages,error FROM generations WHERE addon=? ORDER BY created DESC LIMIT 1", arrayOf(id)).use {if (it.moveToFirst()) JSONObject().put("id", it.getString(0)).put("phase", it.getString(1)).put("pages", it.getInt(2)).apply {if (!it.isNull(3)) put("errorCode", it.getString(3))} else null}
    val phase = latest?.getString("phase") ?: "idle"
    return JSONObject().put("phase", if (phase == "complete") "ready" else phase).put("count", latest?.getString("id")?.let {count(it)} ?: 0).put("generatedAt", current?.optLong("created") ?: 0L).put("hasActive", current != null).put("pages", latest?.getInt("pages") ?: 0).apply {latest?.optString("errorCode")?.takeIf {it.isNotEmpty()}?.let {put("errorCode", it)}}
  }
  fun begin(id: String, version: String, config: String): JSONObject {
    val reusable = db.rawQuery("SELECT id FROM generations WHERE addon=? AND version=? AND config=? AND phase IN ('building','paused','error') ORDER BY created DESC LIMIT 1", arrayOf(id, version, config)).use {if (it.moveToFirst()) it.getString(0) else null}
    if (reusable != null) {
      val state = generation(reusable)!!
      // A rejected empty final generation must be fetched again, not retried forever at commit.
      if (!(state.getString("phase") == "error" && state.getInt("pages") > 0 && state.isNull("cursor") && count(reusable) == 0)) {phase(reusable, "building"); return generation(reusable)!!}
    }
    // A changed package/config cannot reuse another staging generation.
    val obsolete = db.rawQuery("SELECT id FROM generations WHERE addon=? AND phase<>'complete'", arrayOf(id)).use {cursor -> buildList {while (cursor.moveToNext()) add(cursor.getString(0))}}
    db.beginTransaction()
    try {for (old in obsolete) {db.delete("entries", "generation=?", arrayOf(old)); db.delete("generations", "id=?", arrayOf(old))}; db.setTransactionSuccessful()} finally {db.endTransaction()}
    val key = UUID.randomUUID().toString()
    db.insertOrThrow("generations", null, ContentValues().apply {put("id", key); put("addon", id); put("version", version); put("config", config); put("created", System.currentTimeMillis()); put("phase", "building"); put("seen", "[]")})
    return generation(key)!!
  }
  fun phase(generation: String, phase: String, errorCode: String? = null) {db.update("generations", ContentValues().apply {put("phase", phase); if (errorCode == null) putNull("error") else put("error", errorCode)}, "id=?", arrayOf(generation))}
  /** Rows, cursor and completion marker advance in one transaction. */
  fun append(generation: String, page: JSONObject) {
    require(page.keys().asSequence().all {it in setOf("items", "nextCursor")})
    val items = page.getJSONArray("items"); require(items.length() <= 100)
    val state = generation(generation) ?: error("Missing generation")
    val pages = state.getInt("pages"); require(pages < 2000)
    val cursor = page.opt("nextCursor").takeUnless {it == JSONObject.NULL} as? String
    require(!page.optBoolean("pending") && page.has("nextCursor") && (page.isNull("nextCursor") || page.get("nextCursor") is String))
    if (cursor != null) require(cursor.length in 1..512)
    val facets = state.getJSONObject("facets")
    for ((field, name) in listOf("sourceTypes" to "types", "languages" to "languages", "genres" to "genres")) {
      val values = sortedSetOf<String>()
      val previous = facets.optJSONArray(name)
      if (previous != null) for (i in 0 until previous.length()) values.add(previous.getString(i))
      for (i in 0 until items.length()) {val array = items.getJSONObject(i).optJSONArray(field) ?: continue; for (n in 0 until array.length()) values.add(array.getString(n))}
      facets.put(name, JSONArray(values.take(if (name == "genres") 300 else 20)))
    }
    val seen = state.getJSONArray("seen")
    if (cursor != null) {require((0 until seen.length()).none {seen.getString(it) == cursor}); seen.put(cursor)}
    val ids = mutableSetOf<String>()
    for (i in 0 until items.length()) {validateMedia(items.getJSONObject(i)); require(ids.add(items.getJSONObject(i).getString("id")))}
    db.beginTransaction()
    try {
      for (i in 0 until items.length()) {
        val item = items.getJSONObject(i); val id = item.getString("id")
        val previous = db.rawQuery("SELECT data,ordinal FROM entries WHERE generation=? AND id=?", arrayOf(generation, id)).use {if (it.moveToFirst()) JSONObject(it.getString(0)) to it.getInt(1) else null}
        if (previous != null) for (field in listOf("mediaTypes", "genres", "languages", "sourceTypes")) {
          val values = linkedSetOf<String>(); for (array in listOf(previous.first.optJSONArray(field), item.optJSONArray(field))) if (array != null) for (n in 0 until array.length()) values.add(array.getString(n))
          if (values.isNotEmpty()) item.put(field, JSONArray(values.toList()))
        }
        validateMedia(item)
        val types = item.optJSONArray("mediaTypes") ?: JSONArray().put(item.getString("type"))
        db.insertWithOnConflict("entries", null, ContentValues().apply {
          put("generation", generation); put("id", id); put("title", normalized(item.getString("title")))
          put("search", normalized(item.getString("title") + " " + id.replace('-', ' ') + " " + item.getJSONArray("genres").toString()))
          put("movie", if ((0 until types.length()).any {types.getString(it) == "movie"}) 1 else 0); put("series", if ((0 until types.length()).any {types.getString(it) == "series"}) 1 else 0)
          put("genres", tokens(item.optJSONArray("genres"))); put("types", tokens(item.optJSONArray("sourceTypes"))); put("languages", tokens(item.optJSONArray("languages")))
          if (item.has("year")) put("year", item.getInt("year")) else putNull("year")
          put("ordinal", previous?.second ?: pages * 100 + i); put("data", item.toString())
        }, SQLiteDatabase.CONFLICT_REPLACE)
      }
      require(count(generation) <= 50000)
      db.update("generations", ContentValues().apply {if (cursor == null) putNull("cursor") else put("cursor", cursor); put("seen", seen.toString()); put("pages", pages + 1); put("facets", facets.toString()); put("phase", if (cursor == null) "paused" else "building")}, "id=?", arrayOf(generation))
      db.setTransactionSuccessful()
    } finally {db.endTransaction()}
  }
  fun commit(id: String, generation: String, allowEmpty: Boolean) {
    val state = generation(generation) ?: error("Missing generation")
    require(state.isNull("cursor") && state.getInt("pages") > 0 && (allowEmpty || count(generation) > 0))
    db.beginTransaction()
    try {
      db.execSQL("INSERT OR REPLACE INTO active(addon,generation) VALUES(?,?)", arrayOf(id, generation))
      db.update("generations", ContentValues().apply {put("phase", "complete"); put("created", System.currentTimeMillis())}, "id=?", arrayOf(generation))
      // Keep the preceding complete generation for already-issued cursors.
      val remove = db.rawQuery("SELECT id FROM generations WHERE addon=? AND id<>? AND phase='complete' ORDER BY created DESC LIMIT -1 OFFSET 1", arrayOf(id, generation)).use {cursor -> buildList {while (cursor.moveToNext()) add(cursor.getString(0))}}
      for (old in remove) {db.delete("entries", "generation=?", arrayOf(old)); db.delete("generations", "id=?", arrayOf(old))}
      db.setTransactionSuccessful()
    } finally {db.endTransaction()}
  }
  fun query(id: String, cursor: String?, query: JSONObject): JSONObject {
    val selected = if (cursor != null) {require(Regex("g:[a-f0-9-]{36}:[0-9]{1,6}").matches(cursor)); cursor.split(':')[1]} else active(id)
    if (selected == null) {
      check(status(id).getString("phase") !in listOf("error", "paused")) {"CATALOG_SNAPSHOT_ERROR"}
      return JSONObject().put("items", JSONArray()).put("nextCursor", JSONObject.NULL).put("pending", true)
    }
    require(generation(selected)?.getString("phase") == "complete") {"CATALOG_GENERATION_EXPIRED"}
    require(db.rawQuery("SELECT addon FROM generations WHERE id=?", arrayOf(selected)).use {it.moveToFirst() && it.getString(0) == id})
    val offset = cursor?.substringAfterLast(':')?.toInt() ?: 0
    val where = mutableListOf("generation=?"); val args = mutableListOf(selected)
    when (query.optString("mediaType")) {"movie" -> where.add("movie=1"); "series" -> where.add("series=1")}
    val search = query.optString("search").trim(); if (search.isNotEmpty()) {where.add("search LIKE ? ESCAPE '\\'"); args.add("%${like(search)}%")}
    for ((field, column) in listOf("genres" to "genres", "types" to "types", "languages" to "languages")) {
      val values = query.optJSONArray(field) ?: continue
      require(values.length() <= 20)
      val clauses = mutableListOf<String>()
      for (i in 0 until values.length()) {clauses.add("$column LIKE ? ESCAPE '\\'"); args.add("%|${like(values.getString(i)).replace('|', ' ')}|%")}
      if (clauses.isNotEmpty()) where.add("(" + clauses.joinToString(if (field == "genres") " AND " else " OR ") + ")")
    }
    for ((field, op) in listOf("yearMin" to ">=", "yearMax" to "<=")) if (query.has(field)) {where.add("year $op ?"); args.add(query.getInt(field).toString())}
    val order = when (query.optString("sort")) {"titre" -> "title ASC,id ASC"; "recent" -> "year IS NULL ASC,year DESC,ordinal ASC"; "ancien" -> "year IS NULL ASC,year ASC,ordinal ASC"; else -> "ordinal ASC,id ASC"}
    val items = JSONArray()
    db.rawQuery("SELECT data FROM entries WHERE ${where.joinToString(" AND ")} ORDER BY $order LIMIT 49 OFFSET ?", (args + offset.toString()).toTypedArray()).use {rows -> while (rows.moveToNext()) items.put(JSONObject(rows.getString(0)))}
    val more = items.length() > 48; if (more) items.remove(48)
    return JSONObject().put("items", items).put("nextCursor", if (more) "g:$selected:${offset + 48}" else JSONObject.NULL).put("generation", selected)
  }
  fun filters(id: String): JSONObject {
    val result = JSONObject().put("types", JSONArray()).put("languages", JSONArray()).put("genres", JSONArray()).put("statuses", JSONArray()).put("sorts", JSONArray()).put("limits", JSONObject())
    val current = active(id) ?: return result
    val facets = generation(current)?.getJSONObject("facets") ?: JSONObject()
    for (name in listOf("types", "languages", "genres")) result.put(name, facets.optJSONArray(name) ?: JSONArray())
    val sorts = AddonStore(appContext).manifest(id).getJSONObject("catalogueSnapshot").optJSONArray("sorts") ?: JSONArray().put("ajout").put("titre")
    result.put("sorts", JSONArray().apply {for (i in 0 until sorts.length()) put(JSONObject().put("value", sorts.getString(i)).put("label", sorts.getString(i)))})
    return result
  }
}
