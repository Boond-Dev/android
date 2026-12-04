package io.raindrop.raindropio.nativebridge

import android.app.DownloadManager
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Environment
import android.webkit.CookieManager
import android.webkit.MimeTypeMap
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
        } catch (e: Exception) {
        }

        return constants
    }

    /** Drops every cookie, so a server switch cannot leak a session to the next host. */
    @ReactMethod
    fun clearCookies(promise: Promise) {
        try {
            CookieManager.getInstance().removeAllCookies { cleared -> promise.resolve(cleared) }
        } catch (e: Exception) {
            promise.reject("error", e)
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
        val mime: MimeTypeMap = MimeTypeMap.getSingleton()

        // Details
        val uri: Uri = Uri.parse(url)
        val detectedMimeType: String? = mime.getExtensionFromMimeType(cR.getType(uri))

        // Start activity
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, mimeType?.takeIf { it.isNotEmpty() } ?: detectedMimeType)
            flags = Intent.FLAG_ACTIVITY_NO_HISTORY
        }
        getCurrentActivity()?.startActivity(Intent.createChooser(intent, ""))
    }

    /**
     * Boond: downloads a file through Android's DownloadManager so the request
     * carries the app's session cookie (the external browser has no session).
     * Used for backups and exports.
     */
    @ReactMethod
    fun downloadFile(url: String, mimeType: String?) {
        try {
            val uri = Uri.parse(url)
            val request = DownloadManager.Request(uri)

            val cookie = CookieManager.getInstance().getCookie(url)
            if (!cookie.isNullOrEmpty())
                request.addRequestHeader("Cookie", cookie)

            val name = uri.lastPathSegment?.takeIf { it.isNotEmpty() } ?: "download"

            request.setTitle(name)
            if (!mimeType.isNullOrEmpty())
                request.setMimeType(mimeType)
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)

            try {
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
            } catch (e: Exception) {
                request.setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, name)
            }

            val manager = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            manager.enqueue(request)
        } catch (e: Exception) {
        }
    }
}