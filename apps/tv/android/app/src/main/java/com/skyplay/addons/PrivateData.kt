package com.skyplay.addons

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal object PrivateData {
  @Synchronized private fun key(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply {load(null)}
    return (store.getKey("skyplay-private-data", null) as? SecretKey) ?: KeyGenerator.getInstance("AES", "AndroidKeyStore").apply {
      init(KeyGenParameterSpec.Builder("skyplay-private-data", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    }.generateKey()
  }
  fun encode(bytes: ByteArray, namespace: String): ByteArray {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply {init(Cipher.ENCRYPT_MODE, key()); updateAAD(namespace.toByteArray(Charsets.UTF_8))}
    return cipher.iv + cipher.doFinal(bytes)
  }
  fun decode(bytes: ByteArray, namespace: String): ByteArray {
    require(bytes.size >= 28)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply {init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(0, 12))); updateAAD(namespace.toByteArray(Charsets.UTF_8))}
    return cipher.doFinal(bytes.copyOfRange(12, bytes.size))
  }
  fun write(file: File, value: String, namespace: String) {
    val target = AtomicFile(file); val output = target.startWrite()
    try {output.write(encode(value.toByteArray(Charsets.UTF_8), namespace)); target.finishWrite(output)} catch (error: Exception) {target.failWrite(output); throw error}
  }
  fun read(file: File, namespace: String): String? = if (file.isFile) String(decode(file.readBytes(), namespace), Charsets.UTF_8) else null
}
