package com.otpmm.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.*
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : ComponentActivity() {
    private var pending by mutableStateOf<String?>(null)
    private var linked by mutableStateOf(false)
    private var snapshot by mutableStateOf(JSONObject())
    private var busy by mutableStateOf(false)
    private var status by mutableStateOf("")
    private var my by mutableStateOf(false)
    private var alerts by mutableStateOf(false)
    private var services by mutableStateOf(JSONArray())
    private var countries by mutableStateOf(JSONArray())
    private var selected by mutableStateOf("")
    private fun t(en:String, mm:String) = if (my) mm else en
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        if (it) registerPush() else status = t("Notifications blocked","အသိပေးချက် ပိတ်ထားသည်")
    }
    private fun open(tab:String) {
        browse("/portal?tab=$tab")
    }
    private fun browse(path:String) {
        try {
            androidx.browser.customtabs.CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(this,Uri.parse(SITE+path))
        } catch (_:android.content.ActivityNotFoundException) {
            status=t("Install a browser to continue.","ဘရောက်ဇာ ထည့်သွင်းပါ")
        }
    }
    private fun hex(bytes:ByteArray)=bytes.joinToString("") { "%02x".format(it.toInt() and 255) }
    private fun challenge(proof:String)=hex(java.security.MessageDigest.getInstance("SHA-256").digest(proof.toByteArray()))
    private fun google() {
        pending=null
        status=""
        val proof=hex(ByteArray(32).also { java.security.SecureRandom().nextBytes(it) })
        val nextKey=android.util.Base64.encodeToString(ByteArray(32).also { java.security.SecureRandom().nextBytes(it) },android.util.Base64.URL_SAFE or android.util.Base64.NO_WRAP or android.util.Base64.NO_PADDING)
        prefs().edit().remove("pendingCode").putString("pendingKey",nextKey).putString("proof",proof).putLong("started",System.currentTimeMillis()).apply()
        browse("/api/auth/google?android="+challenge(proof))
    }
    private fun completeLogin(uri:Uri?) {
        if (uri==null || linked || busy || !uri.isHierarchical || uri.scheme!="com.otpmm.app" || uri.host!="login") return
        val proof=prefs().getString("proof",null) ?: return
        val code=uri.getQueryParameter("code") ?: return
        if (uri.getQueryParameter("challenge")!=challenge(proof) || !Regex("[0-9a-f]{64}").matches(code)) return
        if (System.currentTimeMillis()-prefs().getLong("started",0L) !in 0L..720000L) {
            status=t("Sign-in expired. Try again.","ပြန်ဝင်ပါ")
            return
        }
        pending=code
        prefs().edit().putString("pendingCode",code).apply()
        runRequest("google",code)
    }
    override fun onNewIntent(intent:Intent) {
        super.onNewIntent(intent)
        if(linked && intent.data==null) runRequest("sync") else completeLogin(intent.data)
    }
    private fun clear() {
        linked=false
        snapshot=JSONObject()
        alerts=false
        prefs().edit().remove("key").remove("pendingKey").remove("pendingCode").remove("proof").remove("snapshot").remove("alerts").apply()
        getSystemService(android.app.NotificationManager::class.java).cancelAll()
    }
    private fun registerPush() {
        if (FirebaseApp.getApps(this).isEmpty()) {
            status=t("Firebase is missing from this build.","Firebase မပါဝင်သေးပါ")
            return
        }
        FirebaseMessaging.getInstance().token.addOnCompleteListener(this) { task ->
            if (task.isSuccessful && linked) runRequest("push",task.result)
            else status=t("Could not register this phone.","ဖုန်းချိတ်ဆက်မရပါ")
        }
    }
    private fun runRequest(op:String, value:String?=null) {
        if (busy) return
        busy=true
        status=""
        lifecycleScope.launch {
            try {
                val res=withContext(Dispatchers.IO) { request(op,value) }
                when(op) {
                    "logout" -> clear()
                    "push" -> {
                        alerts=value!=null
                        prefs().edit().putBoolean("alerts",alerts).apply()
                    }
                    "services","countries" -> {
                        val rows=res.getJSONArray("items")
                        check(res.getString("status")=="ok")
                        if(op=="services") services=rows else countries=rows
                        prefs().edit().putString(op+(value?:""),rows.toString()).apply()
                    }
                    else -> {
                        if(op=="pair"||op=="google"){
                            prefs().edit().remove("pendingKey").remove("pendingCode").remove("proof").putString("key",res.getString("token")).apply()
                            pending=null
                            linked=true
                        }
                        val data=if(op=="pair"||op=="google") withContext(Dispatchers.IO){request("sync")} else res
                        data.put("time",java.text.DateFormat.getDateTimeInstance(3,3).format(java.util.Date()))
                        snapshot=data
                        prefs().edit().putString("snapshot",data.toString()).apply()
                    }
                }
            } catch(e:Expired) {
                clear()
                status=t("Link your phone again.","ဖုန်းပြန်ချိတ်ပါ")
            } catch(e:CancellationException) { throw e }
            catch(e:Exception) {
                if(op=="logout") { clear();status=t("Offline. Revoke this phone on the website.","ဝဘ်ဆိုက်တွင် ဖုန်းဖြုတ်ပါ");return@launch }
                status=if(op=="google"&&!linked) when(e) {
                    is ApiFailure -> when(e.status) {
                        401 -> { pending=null; prefs().edit().remove("pendingCode").apply(); t("Login link expired. Start a new sign-in.","လင့်ခ် သက်တမ်းကုန်ပါပြီ။ ပြန်ဝင်ပါ။") }
                        200 -> t("Unexpected website response","ဝဘ်ဆိုက် တုံ့ပြန်မှု မမှန်ပါ")
                        else -> t("Phone connection failed","ဖုန်းချိတ်ဆက်မရပါ")+" (HTTP "+e.status+")"
                    }
                    is java.io.IOException -> t("Check your network and retry.","အင်တာနက် စစ်ပြီး ထပ်စမ်းပါ။")+" ("+e.javaClass.simpleName+")"
                    else -> t("Invalid server response.","ဆာဗာ တုံ့ပြန်မှု မမှန်ပါ။")
                } else if(op=="pair"&&!linked)t("Check the code and connection.","ကုဒ်နှင့် အင်တာနက် စစ်ပါ")
                    else t("Refresh failed. Saved data may be outdated.","အချက်အလက်ဟောင်း ဖြစ်နိုင်ပါသည်")
            } finally { busy=false }
        }
    }
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        enableEdgeToEdge()
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        linked=prefs().contains("key")
        my=prefs().getBoolean("my",false)
        alerts=prefs().getBoolean("alerts",false)
        snapshot=JSONObject(prefs().getString("snapshot","{}")!!)
        services=JSONArray(prefs().getString("services","[]")!!)
        pending=prefs().getString("pendingCode",null)
        if(linked) runRequest("sync") else completeLogin(intent.data)
        setContent {
            MaterialTheme(colorScheme=if(isSystemInDarkTheme()) darkColorScheme(primary=Color(0xff80dbc4))
                else lightColorScheme(primary=Color(0xff006b59))) {
                Surface(Modifier.fillMaxSize()) { Screen() }
            }
        }
    }

    @Composable private fun Screen() {
        var tab by remember { mutableIntStateOf(0) }
        var fallback by remember { mutableStateOf(false) }
        var code by remember { mutableStateOf("") }
        var query by remember { mutableStateOf("") }
        Column(Modifier.safeDrawingPadding().imePadding().padding(horizontal=18.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                Image(androidx.compose.ui.res.painterResource(R.drawable.wordmark),"OTPMM",Modifier.size(132.dp,30.dp))
                Spacer(Modifier.weight(1f))
                TextButton(onClick={my=!my;prefs().edit().putBoolean("my",my).apply()}) { Text(if(my)"English" else "မြန်မာ") }
            }
            if(busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            if(status.isNotEmpty()) Text(status,color=MaterialTheme.colorScheme.error)
            if(!linked) {
                Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(14.dp)) {
                    Spacer(Modifier.height(36.dp))
                    Text(t("Welcome to OTPMM","OTPMM မှ ကြိုဆိုပါတယ်"),style=MaterialTheme.typography.headlineMedium)
                    pending?.let { retryCode -> Button(onClick={runRequest("google",retryCode)},enabled=!busy){Text(t("Retry connection","ထပ်ချိတ်မည်"))} }
                    Button(onClick={google()},enabled=!busy,modifier=Modifier.fillMaxWidth()) { Text(t("Continue with Google","Google ဖြင့် ဝင်ရန်")) }
                    Text(t("Choose your account, then tap Continue in OTPMM.","အကောင့်ရွေးပြီး အက်ပ်တွင် ဆက်သုံးရန် နှိပ်ပါ။"))
                    TextButton(onClick={fallback=!fallback}) { Text(t("Other sign-in options","အခြားနည်းဖြင့် ဝင်ရန်")) }
                    if(fallback) {
                    Text(t("Sign in on otpmm.com, then copy the Android pairing code from Security.","otpmm.com တွင် ဝင်ပြီး လုံခြုံရေးမှ Android ကုဒ်ကို ကူးပါ။"))
                    OutlinedButton(onClick={open("security")}) { Text(t("Open Security","လုံခြုံရေး ဖွင့်ရန်")) }
                    OutlinedTextField(code,{ code=it.trim().lowercase().take(24) },singleLine=true,label={Text(t("Pairing code","ချိတ်ဆက်ကုဒ်"))},modifier=Modifier.fillMaxWidth())
                    Button(onClick={runRequest("pair",code);code=""},enabled=code.length==24&&!busy,modifier=Modifier.fillMaxWidth()){Text(t("Connect","ချိတ်ဆက်မည်"))}
                    }
                }
                return
            }
            val tabs=listOf(t("Inbox","စာများ"),t("Wallet","ငွေ"),t("Services","ဝန်ဆောင်မှု"),t("Account","အကောင့်"))
            TabRow(selectedTabIndex=tab) {
                tabs.forEachIndexed { i,title -> Tab(selected=tab==i,onClick={
                    tab=i
                    if(i==2&&services.length()==0) runRequest("services")
                },text={Text(title)}) }
            }
            Spacer(Modifier.height(14.dp))
            when(tab) {
                0 -> LazyColumn(verticalArrangement=Arrangement.spacedBy(10.dp)) {
                    item {
                        Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.primaryContainer)){
                            Column(Modifier.padding(18.dp)) {
                                Text(t("Wallet balance","လက်ကျန်ငွေ"))
                                Text(if(snapshot.has("balance")) "%,d MMK".format(snapshot.optLong("balance")) else "—",style=MaterialTheme.typography.headlineMedium)
                                Text(snapshot.optString("time"),style=MaterialTheme.typography.bodySmall)
                            }
                        }
                        TextButton(onClick={runRequest("sync")},enabled=!busy){Text(t("Refresh","ပြန်စစ်မည်"))}
                    }
                    val inbox=snapshot.optJSONArray("inbox")?:JSONArray()
                    if(inbox.length()==0)item { Text(t("No updates yet","အသိပေးချက် မရှိသေးပါ")) }
                    items(inbox.length()){ i ->
                        val row=inbox.getJSONObject(i)
                        Text(row.getString("body"))
                        Text(row.optString("created").take(16).replace("T"," ")+" UTC",style=MaterialTheme.typography.labelSmall)
                        HorizontalDivider()
                    }
                }
                1 -> LazyColumn(verticalArrangement=Arrangement.spacedBy(10.dp)) {
                    item {
                        Text(if(snapshot.has("balance")) "%,d MMK".format(snapshot.optLong("balance")) else "—",style=MaterialTheme.typography.headlineMedium)
                        Row {
                            Button(onClick={open("wallet")}){Text(t("Top up","ငွေဖြည့်ရန်"))}
                            TextButton(onClick={runRequest("sync")},enabled=!busy){Text(t("Refresh","ပြန်စစ်မည်"))}
                        }
                        Text(t("Recent transactions","ငွေစာရင်းမှတ်တမ်း"))
                    }
                    val entries=snapshot.optJSONArray("ledger")?:JSONArray()
                    if(entries.length()==0)item { Text(t("No transactions yet","ငွေစာရင်း မရှိသေးပါ")) }
                    items(entries.length()){ i ->
                        val row=entries.getJSONObject(i)
                        Row {
                            Text(row.optString("reason"),Modifier.weight(1f))
                            Text("%+,d MMK".format(row.optLong("amount")))
                        }
                        Text(row.optString("created").take(16).replace("T"," ")+" UTC",style=MaterialTheme.typography.labelSmall)
                        HorizontalDivider()
                    }
                }
                2 -> {
                    Row(verticalAlignment=Alignment.CenterVertically) {
                        if(selected.isEmpty()) TextButton(onClick={open("home")}){Text(t("Open store","ဆိုင်ဖွင့်ရန်"))}
                        if(selected.isNotEmpty()) TextButton(enabled=!busy,onClick={selected="";query=""}){Text("‹ $selected")}
                        TextButton(enabled=!busy,onClick={if(selected.isEmpty()) runRequest("services") else runRequest("countries",selected)}){Text(t("Refresh","ပြန်စစ်မည်"))}
                    }
                    OutlinedTextField(query,{query=it},singleLine=true,label={Text(t("Search","ရှာရန်"))},modifier=Modifier.fillMaxWidth())
                    Text(t("Saved listings • Availability may change","သိမ်းထားသောစာရင်း • ပြောင်းလဲနိုင်သည်"),style=MaterialTheme.typography.bodySmall)
                    val rows=if(selected.isEmpty())services else countries
                    val filtered=(0 until rows.length()).map{rows.getJSONObject(it)}.filter{it.optString("name").contains(query,true)}
                    LazyColumn {
                        items(filtered){ row ->
                            Row(Modifier.fillMaxWidth().clickable(enabled=selected.isEmpty()&&!busy){
                                selected=row.getString("id");query=""
                                countries=JSONArray(prefs().getString("countries"+selected,"[]")!!)
                                if(countries.length()==0)runRequest("countries",selected)
                            }.padding(vertical=14.dp)){
                                Text(row.getString("name"),Modifier.weight(1f))
                                Text(if(selected.isEmpty())row.optString("countries")+" ›" else row.optString("price")+" MMK")
                            }
                            HorizontalDivider()
                        }
                    }
                }
                else -> Column(Modifier.verticalScroll(rememberScrollState())) {
                    Row(verticalAlignment=Alignment.CenterVertically){
                        Text(t("Push notifications","အသိပေးချက်များ"),Modifier.weight(1f))
                        Switch(checked=alerts,enabled=!busy,onCheckedChange={
                            if(!it)runRequest("push")
                            else if(android.os.Build.VERSION.SDK_INT>=33)permission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                            else registerPush()
                        })
                    }
                    for((id,label) in listOf("orders" to t("Orders","အော်ဒါ"),"saved" to t("Saved","သိမ်းထားသည်"),"support" to t("Support","အကူအညီ"),"security" to t("Security","လုံခြုံရေး"),"privacy" to t("Privacy","ကိုယ်ရေးလုံခြုံမှု"))){
                        TextButton(onClick={open(id)}){Text(label+" ↗")}
                    }
                    Text(t("Disconnecting does not sign out of your browser.","ဖုန်းဖြုတ်ပြီးနောက် ဘရောက်ဇာတွင် သီးခြားထွက်ပါ။"),style=MaterialTheme.typography.bodySmall)
                    OutlinedButton(enabled=!busy,onClick={runRequest("logout");tab=0}){Text(t("Disconnect phone","ဖုန်းဖြုတ်မည်"))}
                }
            }
        }
    }
}
