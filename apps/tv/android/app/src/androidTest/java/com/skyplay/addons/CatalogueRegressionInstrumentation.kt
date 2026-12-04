package com.skyplay.addons

import android.app.Activity
import android.app.Instrumentation
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.database.sqlite.SQLiteDatabase
import android.os.*
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** Real Binder + SQLite regression checks; no network or third-party test runtime. */
class CatalogueRegressionInstrumentation : Instrumentation() {
  override fun onCreate(arguments: Bundle?) {super.onCreate(arguments); start()}

  override fun onStart() {
    val result = Bundle()
    try {
      checkBinderReply()
      checkExistingDatabase()
      checkFailedBuildDoesNotRestart()
      result.putString("stream", "Catalogue regression checks passed: Binder reply, SQLite migration, failure retry guard.\n")
      finish(Activity.RESULT_OK, result)
    } catch (error: Throwable) {
      result.putString("stream", "Catalogue regression failure: ${error.javaClass.simpleName}: ${error.message}\n")
      finish(Activity.RESULT_CANCELED, result)
    }
  }

  private fun checkBinderReply() {
    val connected = CompletableFuture<Messenger>()
    val response = CompletableFuture<Int>()
    val connection = object : ServiceConnection {
      override fun onServiceConnected(name: ComponentName, binder: IBinder) {connected.complete(Messenger(binder))}
      override fun onServiceDisconnected(name: ComponentName) {response.completeExceptionally(IllegalStateException("Service crashed during IPC"))}
    }
    val local = object : ResultReceiver(Handler(Looper.getMainLooper())) {
      override fun onReceiveResult(code: Int, data: Bundle?) {if (code != 2) response.complete(code)}
    }
    val remote = AddonReply.remote(local)
    check(remote.javaClass == ResultReceiver::class.java) {"Application callback class crossed Binder"}
    check(targetContext.bindService(Intent(targetContext, AddonService::class.java), connection, Context.BIND_AUTO_CREATE))
    try {
      // Rejected before plugin lookup or HTTP. A reply proves cross-process unmarshalling works.
      connected.get(10, TimeUnit.SECONDS).send(Message.obtain().apply {data = Bundle().apply {
        putString("id", "org.skyplay.regression"); putString("method", "invalidRegressionProbe")
        putString("requestId", "regression-ipc"); putString("args", "{}"); putParcelable("reply", remote)
      }})
      check(response.get(10, TimeUnit.SECONDS) == 1) {"Missing validation error reply"}
    } finally {targetContext.unbindService(connection)}
  }

  private fun checkExistingDatabase() {
    // Opening the production helper must migrate an existing installation without clearing it.
    CatalogueStore(targetContext).status("org.skyplay.anime-sama")
    val db = SQLiteDatabase.openDatabase(targetContext.getDatabasePath("catalogues.db").path, null, SQLiteDatabase.OPEN_READONLY)
    try {
      check(db.version == 2)
      val columns = db.rawQuery("PRAGMA table_info(generations)", null).use {cursor -> buildSet {while (cursor.moveToNext()) add(cursor.getString(1))}}
      check(columns.containsAll(listOf("facets", "error"))) {"Catalogue migration incomplete"}
    } finally {db.close()}
  }

  private fun checkFailedBuildDoesNotRestart() {
    val id = "org.skyplay.regression"
    val store = AddonStore(targetContext)
    check(!java.io.File(store.directory(id), "manifest.json").exists()) {"Regression ID already installed"}
    val manifest = """{"id":"$id","apiVersion":1,"name":"Regression fixture","version":"1.0.0","license":"MIT","category":"video","domains":[],"catalogueSnapshot":{"refreshSetting":"refresh"},"settings":[{"id":"catalogue","title":"Catalogue","fields":[{"id":"refresh","type":"select","label":"Refresh","default":"0","options":[{"value":"0","label":"Manual"}]}]}]}"""
    val bytes = ByteArrayOutputStream()
    ZipOutputStream(bytes).use {zip -> for ((name, value) in mapOf("manifest.json" to manifest, "LICENSE" to "MIT", "index.js" to "var addon={catalogBuild:function(){throw Error('Expected regression failure');}};")) {
      zip.putNextEntry(ZipEntry(name)); zip.write(value.toByteArray(Charsets.UTF_8)); zip.closeEntry()
    }}
    store.install(bytes.toByteArray().inputStream())
    try {
      store.setEnabled(id, true)
      try {CatalogueScheduler.ensure(targetContext, id, force = true).get(30, TimeUnit.SECONDS); error("Invalid plugin unexpectedly succeeded")} catch (error: java.util.concurrent.ExecutionException) { /* Expected, bounded failure. */ }
      val before = CatalogueStore(targetContext).status(id)
      check(before.getString("phase") == "error") {"Failure was treated as a suspension"}
      repeat(5) {CatalogueScheduler.ensure(targetContext, id).get(2, TimeUnit.SECONDS)}
      check(!CatalogueScheduler.isRunning(id)) {"Read request restarted the failed build"}
      val after = CatalogueStore(targetContext).status(id)
      check(after.getString("phase") == "error" && after.getInt("pages") == before.getInt("pages"))
    } finally {CatalogueScheduler.remove(targetContext, id); store.remove(id)}
  }
}
