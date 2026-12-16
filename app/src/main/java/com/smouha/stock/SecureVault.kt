package com.smouha.stock

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Hardware-backed AndroidKeyStore AES-256-GCM vault for persisting the Smouha Stock license key.
 */
object SecureVault {
    private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
    private const val KEY_ALIAS_LICENSE = "smouha_stock_license_aes_v58"
    private const val PREFS_VAULT_NAME = "smouha_secure_vault_v58"
    private const val PREF_KEY_ENC_LICENSE = "enc_license_blob"

    private fun getOrCreateHardwareAesKey(): SecretKey {
        val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        val existing = ks.getEntry(KEY_ALIAS_LICENSE, null) as? KeyStore.SecretKeyEntry
        if (existing != null) return existing.secretKey

        val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS_LICENSE,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        keyGen.init(spec)
        return keyGen.generateKey()
    }

    fun writeEncryptedLicense(context: Context, plainKey: String) {
        val prefs = context.getSharedPreferences(PREFS_VAULT_NAME, Context.MODE_PRIVATE)
        val clean = plainKey.trim()
        if (clean.isEmpty()) {
            prefs.edit().remove(PREF_KEY_ENC_LICENSE).apply()
            return
        }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateHardwareAesKey())
        val iv = cipher.iv
        val cipherBytes = cipher.doFinal(clean.toByteArray(Charsets.UTF_8))
        val packed = Base64.encodeToString(iv, Base64.NO_WRAP) + ":" +
            Base64.encodeToString(cipherBytes, Base64.NO_WRAP)
        prefs.edit().putString(PREF_KEY_ENC_LICENSE, packed).apply()
    }

    fun readEncryptedLicense(context: Context): String {
        return try {
            val prefs = context.getSharedPreferences(PREFS_VAULT_NAME, Context.MODE_PRIVATE)
            val packed = prefs.getString(PREF_KEY_ENC_LICENSE, null) ?: return ""
            val parts = packed.split(":")
            if (parts.size != 2) return ""
            val iv = Base64.decode(parts[0], Base64.NO_WRAP)
            val cipherBytes = Base64.decode(parts[1], Base64.NO_WRAP)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateHardwareAesKey(), GCMParameterSpec(128, iv))
            String(cipher.doFinal(cipherBytes), Charsets.UTF_8).trim()
        } catch (_: Exception) {
            ""
        }
    }
}
