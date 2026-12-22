package io.raindrop.raindropio.nativebridge

import com.facebook.react.bridge.Arguments
import okhttp3.Call
import okhttp3.Callback
import okhttp3.CookieJar
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import java.io.IOException
import java.util.concurrent.TimeUnit
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.webkit.CookieManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class NativeBridge(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    private val context: ReactApplicationContext = reactContext

    override fun getName(): String {
        return "NativeBridge"
    }

    override fun getConstants(): Map<String, Any> {
        val constants: MutableMap<String, Any> = HashMap()

        // Is Tablet?
        constants["isTablet"] = false
        try {
            val layout = this.context.resources.configuration.screenLayout and Configuration.SCREENLAYOUT_SIZE_MASK
            constants["isTablet"] = layout == Configuration.SCREENLAYOUT_SIZE_LARGE || layout == Configuration.SCREENLAYOUT_SIZE_XLARGE
        } catch (e: Exception) {
        }

        // Version
        constants["appVersion"] = "0.0.0"
        try {
            val packageManager: PackageManager = this.context.packageManager
            val packageName: String = this.context.packageName
            val info: PackageInfo = packageManager.getPackageInfo(packageName, 0)
            constants["appVersion"] = info.versionName ?: "0.0.0"
            constants["appVersionCode"] = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
                info.longVersionCode
            else
                @Suppress("DEPRECATION") info.versionCode.toLong()
        } catch (e: Exception) {
        }

        return constants
    }

    /** Drops every cookie, so a server switch cannot leak a session to the next host. */
    @ReactMethod
    fun clearCookies(promise: Promise) {
        try {
            val manager = CookieManager.getInstance()
            manager.removeAllCookies { cleared ->
                try {
                    manager.flush()
                    promise.resolve(cleared)
                } catch (e: Exception) {
                    promise.reject("error", e)
                }
            }
        } catch (e: Exception) {
            promise.reject("error", e)
        }
    }

    // Independent of the WebView and React Native session. peekBody bounds the
    // decoded bytes even for compressed or chunked pages without a length header.
    private val previews by lazy {
        OkHttpClient.Builder().cookieJar(CookieJar.NO_COOKIES).build()
    }

    @ReactMethod
    fun readPreview(link: String, agent: String, timeout: Double, maxBytes: Double, promise: Promise) {
        try {
            val request = Request.Builder().url(link)
                .header("User-Agent", agent)
                .header("Accept", "text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5")
                .header("Accept-Language", "en;q=0.9,*;q=0.5")
                .build()
            val call = previews.newCall(request)
            call.timeout().timeout(timeout.toLong().coerceIn(1L, 12000L), TimeUnit.MILLISECONDS)
            call.enqueue(object : Callback {
                override fun onFailure(call: Call, e: IOException) {
                    promise.reject("preview", "Page unavailable")
                }

                override fun onResponse(call: Call, response: Response) {
                    try {
                        response.use {
                            if (!it.isSuccessful) throw IOException()
                            val type = it.header("Content-Type").orEmpty().lowercase()
                            val result = Arguments.createMap()
                            result.putString("url", it.request.url.toString())
                            result.putString("contentType", type)
                            if (type.isEmpty() || type.contains("text/html") || type.contains("application/xhtml+xml")) {
                                val limit = maxBytes.toLong().coerceIn(1L, 512L * 1024L)
                                result.putString("html", it.peekBody(limit).string())
                            }
                            promise.resolve(result)
                        }
                    } catch (_: Exception) {
                        promise.reject("preview", "Page unavailable")
                    }
                }
            })
        } catch (_: Exception) {
            promise.reject("preview", "Invalid page address")
        }
    }

    /** Reads text from the clipboard, for the "paste address" shortcut. */
    @ReactMethod
    fun readClipboard(promise: Promise) {
        try {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
            val clip = clipboard.primaryClip
            val text = if (clip != null && clip.itemCount > 0) clip.getItemAt(0).coerceToText(context)?.toString() else null
            promise.resolve(text ?: "")
        } catch (e: Exception) {
            promise.resolve("")
        }
    }

    /** Copies text to the clipboard (recovery codes, diagnostics, invite links). */
    @ReactMethod
    fun copyText(text: String) {
        try {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
            clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Boond", text))
        } catch (e: Exception) {
        }
    }

    @ReactMethod
    fun openFileUrl(url: String, mimeType: String?) {
        val cR: ContentResolver = context.contentResolver

        val uri: Uri = Uri.parse(url)

        // getType() is already a MIME type; mapping it through
        // getExtensionFromMimeType() turned "application/pdf" into "pdf"
        val resolved = mimeType?.takeIf { it.isNotEmpty() }
            ?: cR.getType(uri)
            ?: "*/*"

        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, resolved)
            addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }

        try {
            getCurrentActivity()?.startActivity(Intent.createChooser(intent, ""))
        } catch (e: ActivityNotFoundException) {
            // no app can open this type: nothing sensible left to do
        } catch (e: Exception) {
        }
    }

    /**
     * Boond: downloads a file through Android's DownloadManager so the request
     * carries the app's session cookie (the external browser has no session).
     * Resolves with the download id, rejects with a message the caller can show.
     * `fileName` is the friendly name shown in Downloads and in the notification.
     */
    @ReactMethod
    fun downloadFile(url: String, mimeType: String?, fileName: String?, promise: Promise) {
        try {
            val uri = Uri.parse(url)
            if (uri.scheme != "http" && uri.scheme != "https") {
                promise.reject("invalid_url", "Only http(s) downloads are supported")
                return
            }

            val request = DownloadManager.Request(uri)

            val cookie = CookieManager.getInstance().getCookie(url)
            if (!cookie.isNullOrEmpty())
                request.addRequestHeader("Cookie", cookie)

            val name = fileName?.takeIf { it.isNotBlank() }
                ?: uri.lastPathSegment?.takeIf { it.isNotEmpty() }
                ?: "boond-download"

            request.setTitle(name)
            request.setDescription("Boond")
            if (!mimeType.isNullOrEmpty())
                request.setMimeType(mimeType)
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)

            try {
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
            } catch (e: Exception) {
                request.setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, name)
            }

            val manager = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            promise.resolve(manager.enqueue(request).toString())
        } catch (e: Exception) {
            promise.reject("download_failed", e.message ?: "Could not start the download", e)
        }
    }
}