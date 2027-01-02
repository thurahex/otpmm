package com.otpmm.app

import android.app.*
import android.content.*
import android.content.pm.PackageManager
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

const val SITE = "https://otpmm.com"
fun Context.prefs() = getSharedPreferences("account", Context.MODE_PRIVATE)
class Expired : Exception()

fun Context.request(op: String, value: String? = null): JSONObject {
    val store = prefs()
    val key = store.getString("key", null)
    val data = JSONObject().put("op", op)
    if (op == "google") data.put("code", value).put("verifier",store.getString("proof",null))
    if (op == "pair") data.put("code", value)
    if (op == "push") data.put("push", value ?: JSONObject.NULL)
    val url = when(op) {
        "services" -> "/api/catalog?provider=standard&scope=services"
        "countries" -> "/api/catalog?provider=standard&scope=countries&product=" +
            java.net.URLEncoder.encode(value, "UTF-8")
        else -> "/api/mobile"
    }
    val conn = URL(SITE + url).openConnection() as HttpURLConnection
    try {
        conn.instanceFollowRedirects = false
        conn.connectTimeout = 10000
        conn.readTimeout = 20000
        if (url == "/api/mobile") {
            conn.requestMethod = "POST"
            conn.setRequestProperty("Content-Type", "application/json")
            if (key != null) conn.setRequestProperty("Authorization", "Bearer $key")
            conn.doOutput = true
            conn.outputStream.use { it.write(data.toString().toByteArray()) }
        }
        if (conn.responseCode == 401 && key != null) throw Expired()
        check(conn.responseCode == 200)
        return JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
    } finally { conn.disconnect() }
}

class Alerts : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        if (prefs().contains("key") && prefs().getBoolean("alerts", false))
            runCatching { request("push", token) }
    }
    override fun onMessageReceived(message: RemoteMessage) {
        if (!prefs().contains("key") || !prefs().getBoolean("alerts", false)) return
        if (android.os.Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("account","Account updates",NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE)
        manager.notify(1, Notification.Builder(this,"account").setSmallIcon(R.drawable.mark)
            .setContentTitle("OTPMM").setContentText(if(prefs().getBoolean("my",false)) "အသိပေးချက်အသစ် ရှိပါသည်" else "You have a new account update")
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(open).build())
    }
}
