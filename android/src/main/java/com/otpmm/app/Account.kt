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
class OrderFailure(val reason:String):Exception()
class ApiFailure(val status:Int) : Exception()
class Expired : Exception()

fun Context.request(op: String, value: String? = null): JSONObject {
    val store = prefs()
    val key = store.getString("key", null)
    val data = if(op in listOf("deposit","ticket","reply","nativeGoogle","order","cancel","finish","detail")) JSONObject(requireNotNull(value)).put("op",op) else JSONObject().put("op",op)
    if (op == "google") data.put("code", value).put("verifier",store.getString("proof",null)).put("deviceKey",store.getString("pendingKey",null))
    if (op == "pair") data.put("code", value)
    if (op == "push") data.put("push", value ?: JSONObject.NULL)
    val url = when(op) {
        "services" -> "/api/catalog?provider=standard&scope=services"
        "operators" -> {
            val params=JSONObject(requireNotNull(value))
            "/api/catalog?provider=standard&scope=operators&product="+java.net.URLEncoder.encode(params.getString("service"),"UTF-8")+
                "&id="+java.net.URLEncoder.encode(params.getString("country"),"UTF-8")
        }
        "countries" -> "/api/catalog?provider=standard&scope=countries&product=" +
            java.net.URLEncoder.encode(value, "UTF-8")
        else -> "/api/mobile"
    }
    var target = URL(SITE + url)
    repeat(2) { attempt ->
    val conn = target.openConnection() as HttpURLConnection
    try {
        conn.instanceFollowRedirects = false
        conn.connectTimeout = 10000
        conn.readTimeout = 55000
        conn.setRequestProperty("Accept","application/json")
        conn.setRequestProperty("User-Agent","OTPMM-Android/1.1.0")
        if (url == "/api/mobile") {
            conn.requestMethod = "POST"
            conn.setRequestProperty("Content-Type", "application/json")
            if (key != null) conn.setRequestProperty("Authorization", "Bearer $key")
            conn.doOutput = true
            val payload=data.toString().toByteArray(Charsets.UTF_8)
            conn.setFixedLengthStreamingMode(payload.size)
            conn.outputStream.use { it.write(payload) }
        }
        val status=conn.responseCode
        if (attempt==0 && status in listOf(301,302,307,308)) {
            val location=conn.getHeaderField("Location") ?: throw ApiFailure(status)
            val next=URL(target,location)
            if(next.protocol!="https" || next.host !in setOf("otpmm.com","www.otpmm.com") ||
                next.userInfo!=null || next.port !in setOf(-1,443) || next.file!=target.file || next.ref!=null) throw ApiFailure(status)
            target=next
            return@repeat
        }
        if (status == 401 && key != null) throw Expired()
        if(status==409 && op in listOf("order","cancel","finish")){
            val reason=runCatching{JSONObject(conn.errorStream.bufferedReader().use{it.readText()}).getString("error")}.getOrDefault("UNAVAILABLE")
            throw OrderFailure(reason)
        }
        if (status != 200) throw ApiFailure(status)
        if (!conn.contentType.orEmpty().contains("application/json",true)) throw ApiFailure(200)
        return JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
    } finally { conn.disconnect() }
    }
    throw ApiFailure(308)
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
        val key=prefs().getString("key",null)?:return
        fun digest(value:String)=java.security.MessageDigest.getInstance("SHA-256").digest(value.toByteArray()).joinToString(""){"%02x".format(it.toInt() and 255)}
        if(message.data["tag"]!=digest(digest(key)).take(24))return
        val events=runCatching{org.json.JSONArray(message.data["events"]?:"[]")}.getOrNull()?:return
        val my=prefs().getBoolean("my",false)
        for(i in 0 until events.length()){
            val item=events.optJSONObject(i)?:continue
            val id=item.optString("id").toLongOrNull()?:continue
            val page=item.optString("page")
            val ref=item.optString("ref").toLongOrNull()?:0L
            val group=if(ref>0)"$page:$ref" else "notice:$id"
            val cursor="notice_"+group
            if(prefs().getLong(cursor,0L)>=id)continue
            val title=item.optString(if(my)"myTitle" else "title")
            val summary=item.optString(if(my)"mySummary" else "summary")
            val open=PendingIntent.getActivity(this,group.hashCode(),Intent(this,MainActivity::class.java)
                .putExtra("notice",true).putExtra("page",page).putExtra("ref",ref)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val publicVersion=Notification.Builder(this,"account").setSmallIcon(R.drawable.mark)
                .setContentTitle("OTPMM").setContentText(if(my)"အသိပေးချက်အသစ်" else "New notification").build()
            manager.notify(group,1,Notification.Builder(this,"account").setSmallIcon(R.drawable.mark)
                .setContentTitle(title).setContentText(summary).setStyle(Notification.BigTextStyle().bigText(summary))
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(publicVersion)
                .setAutoCancel(true).setContentIntent(open).build())
            prefs().edit().putLong(cursor,id).apply()
        }
    }
}
