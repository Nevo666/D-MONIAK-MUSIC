package com.darkwave.music

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.app.PendingIntent
import android.os.ParcelFileDescriptor
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.nio.charset.Charset
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.graphics.Color
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private val filePickerRequest = 4107
    private val audioPermissionRequest = 4108
    private val audioWriteRequest = 4109
    private var pendingAudioWrite: (() -> Unit)? = null
    private var pageLoaded = false

    private fun audioPermission(): String = if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_AUDIO else Manifest.permission.READ_EXTERNAL_STORAGE
    private fun hasAudioPermission(): Boolean = Build.VERSION.SDK_INT < 23 || checkSelfPermission(audioPermission()) == PackageManager.PERMISSION_GRANTED

    inner class AudioBridge {
        @JavascriptInterface fun hasAudioPermission(): Boolean = this@MainActivity.hasAudioPermission()

        @JavascriptInterface fun requestAudioPermission() {
            runOnUiThread {
                if (hasAudioPermission()) {
                    webView.evaluateJavascript("window.onNativeAudioPermissionResult && window.onNativeAudioPermissionResult(true)", null)
                } else {
                    requestPermissions(arrayOf(audioPermission()), audioPermissionRequest)
                }
            }
        }

        @JavascriptInterface fun writeMp3Tags(uriText: String, title: String, artist: String, album: String, coverDataUrl: String) {
            runOnUiThread {
                try {
                    val uri = Uri.parse(uriText)
                    val write = {
                        try {
                            val original = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                                ?: throw IllegalStateException("Impossible de lire le fichier original")
                            val edited = buildTaggedMp3(original, title, artist, album, coverDataUrl)
                            val backupDir = File(filesDir, "audio-backups").apply { mkdirs() }
                            val backup = File(backupDir, "${System.currentTimeMillis()}-${uri.lastPathSegment ?: "audio"}.mp3")
                            FileOutputStream(backup).use { it.write(original) }
                            contentResolver.openFileDescriptor(uri, "rwt")?.use { pfd ->
                                FileOutputStream(pfd.fileDescriptor).use { it.write(edited); it.flush() }
                            } ?: throw IllegalStateException("Accès en écriture refusé")
                            webView.evaluateJavascript("window.onNativeMp3WriteResult && window.onNativeMp3WriteResult(true, 'Tags MP3 écrits dans le fichier original. Sauvegarde créée.')", null)
                        } catch (e: Exception) {
                            val msg = (e.message ?: "Erreur d’écriture").replace("\\", "\\\\").replace("'", "\\'")
                            webView.evaluateJavascript("window.onNativeMp3WriteResult && window.onNativeMp3WriteResult(false, '$msg')", null)
                        }
                    }
                    if (Build.VERSION.SDK_INT >= 30) {
                        pendingAudioWrite = write
                        val request = MediaStore.createWriteRequest(contentResolver, listOf(uri))
                        startIntentSenderForResult(request.intentSender, audioWriteRequest, null, 0, 0, 0)
                    } else write()
                } catch (e: Exception) {
                    val msg = (e.message ?: "Erreur").replace("'", "\\'")
                    webView.evaluateJavascript("window.onNativeMp3WriteResult && window.onNativeMp3WriteResult(false, '$msg')", null)
                }
            }
        }

        private fun buildTaggedMp3(original: ByteArray, title: String, artist: String, album: String, coverDataUrl: String): ByteArray {
            var audioStart = 0
            if (original.size >= 10 && String(original, 0, 3, Charsets.ISO_8859_1) == "ID3") {
                val size = ((original[6].toInt() and 0x7f) shl 21) or ((original[7].toInt() and 0x7f) shl 14) or ((original[8].toInt() and 0x7f) shl 7) or (original[9].toInt() and 0x7f)
                audioStart = (10 + size).coerceAtMost(original.size)
                if ((original[5].toInt() and 0x10) != 0) audioStart = (audioStart + 10).coerceAtMost(original.size)
            }
            val frames = ByteArrayOutputStream()
            fun frame(id: String, payload: ByteArray) {
                frames.write(id.toByteArray(Charsets.ISO_8859_1))
                val n = payload.size
                frames.write(byteArrayOf(((n shr 21) and 0x7f).toByte(), ((n shr 14) and 0x7f).toByte(), ((n shr 7) and 0x7f).toByte(), (n and 0x7f).toByte(), 0, 0))
                frames.write(payload)
            }
            fun textFrame(id: String, value: String) { if (value.isNotBlank()) frame(id, byteArrayOf(3) + value.toByteArray(Charsets.UTF_8)) }
            textFrame("TIT2", title); textFrame("TPE1", artist); textFrame("TALB", album)
            if (!coverDataUrl.startsWith("data:image/") && audioStart >= 10) {
                try {
                    val version = original[3].toInt() and 0xff
                    var pos = 10
                    while (pos + 10 <= audioStart) {
                        val id = String(original, pos, 4, Charsets.ISO_8859_1)
                        if (id.any { it == '\u0000' }) break
                        val b0 = original[pos + 4].toInt() and 0xff; val b1 = original[pos + 5].toInt() and 0xff
                        val b2 = original[pos + 6].toInt() and 0xff; val b3 = original[pos + 7].toInt() and 0xff
                        val size = if (version >= 4) (b0 shl 21) or (b1 shl 14) or (b2 shl 7) or b3 else (b0 shl 24) or (b1 shl 16) or (b2 shl 8) or b3
                        if (size <= 0 || pos + 10 + size > audioStart) break
                        if (id == "APIC") { frame("APIC", original.copyOfRange(pos + 10, pos + 10 + size)); break }
                        pos += 10 + size
                    }
                } catch (_: Exception) { }
            }
            if (coverDataUrl.startsWith("data:image/")) {
                val comma = coverDataUrl.indexOf(',')
                if (comma > 0) {
                    val mime = coverDataUrl.substring(5, coverDataUrl.indexOf(';')).take(64)
                    val image = Base64.decode(coverDataUrl.substring(comma + 1), Base64.DEFAULT)
                    if (image.isNotEmpty() && image.size <= 8 * 1024 * 1024) {
                        val apic = ByteArrayOutputStream(); apic.write(3); apic.write(mime.toByteArray(Charsets.ISO_8859_1)); apic.write(0); apic.write(3); apic.write(0); apic.write(image)
                        frame("APIC", apic.toByteArray())
                    }
                }
            }
            val body = frames.toByteArray(); val n = body.size
            val header = byteArrayOf('I'.code.toByte(), 'D'.code.toByte(), '3'.code.toByte(), 4, 0, 0, ((n shr 21) and 0x7f).toByte(), ((n shr 14) and 0x7f).toByte(), ((n shr 7) and 0x7f).toByte(), (n and 0x7f).toByte())
            return header + body + original.copyOfRange(audioStart, original.size)
        }

        @JavascriptInterface fun scanAudioLibrary(): String {
            if (!hasAudioPermission()) return "[]"
            val result = JSONArray()
            val collection: Uri = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
            val projection = arrayOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.DATE_MODIFIED,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM
            )
            val selection: String? = null
            val sortOrder = "${MediaStore.Audio.Media.TITLE} COLLATE NOCASE ASC"
            var cursor: Cursor? = null
            try {
                cursor = contentResolver.query(collection, projection, selection, null, sortOrder)
                cursor?.use { c ->
                    val idCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
                    val nameCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)
                    val sizeCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
                    val dateCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_MODIFIED)
                    val mimeCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE)
                    val titleCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
                    val artistCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
                    val albumCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
                    while (c.moveToNext()) {
                        val id = c.getLong(idCol)
                        val uri = Uri.withAppendedPath(collection, id.toString())
                        val item = JSONObject()
                        item.put("uri", uri.toString())
                        item.put("name", c.getString(nameCol) ?: "Audio $id")
                        item.put("size", c.getLong(sizeCol))
                        item.put("dateModified", c.getLong(dateCol))
                        item.put("mimeType", c.getString(mimeCol) ?: "audio/*")
                        item.put("title", c.getString(titleCol) ?: "")
                        item.put("artist", c.getString(artistCol) ?: "")
                        item.put("album", c.getString(albumCol) ?: "")
                        result.put(item)
                    }
                }
            } catch (_: Exception) {
                return "[]"
            }
            return result.toString()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(12, 7, 18)
        window.navigationBarColor = Color.rgb(12, 7, 18)
        window.decorView.systemUiVisibility = 0

        webView = WebView(this)
        webView.setBackgroundColor(Color.rgb(12, 7, 18))
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true
        webView.settings.allowContentAccess = true
        webView.settings.mediaPlaybackRequiresUserGesture = true
        webView.settings.javaScriptCanOpenWindowsAutomatically = false
        webView.addJavascriptInterface(AudioBridge(), "AndroidAudio")
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = false
            override fun onPageFinished(view: WebView?, url: String?) {
                pageLoaded = true
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(webView: WebView?, callback: ValueCallback<Array<Uri>>?, params: FileChooserParams?): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("audio/*", "image/*"))
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }
                return try {
                    startActivityForResult(intent, filePickerRequest)
                    true
                } catch (_: Exception) {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = null
                    false
                }
            }
        }
        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized && pageLoaded) {
            webView.post { webView.evaluateJavascript("window.onNativeAppResume && window.onNativeAppResume()", null) }
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == audioPermissionRequest) {
            val granted = hasAudioPermission()
            webView.evaluateJavascript("window.onNativeAudioPermissionResult && window.onNativeAudioPermissionResult($granted)", null)
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == audioWriteRequest) {
            val action = pendingAudioWrite; pendingAudioWrite = null
            if (resultCode == Activity.RESULT_OK) action?.invoke()
            else webView.evaluateJavascript("window.onNativeMp3WriteResult && window.onNativeMp3WriteResult(false, 'Autorisation d’écriture refusée. Le fichier original n’a pas été modifié.')", null)
        }
        if (requestCode == filePickerRequest) {
            val results: Array<Uri>? = if (resultCode == Activity.RESULT_OK && data != null) {
                val clip = data.clipData
                when {
                    clip != null -> Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                    data.data != null -> arrayOf(data.data!!)
                    else -> null
                }
            } else null
            filePathCallback?.onReceiveValue(results)
            filePathCallback = null
        }
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }
}
