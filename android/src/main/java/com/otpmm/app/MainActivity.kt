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
    private var page by mutableIntStateOf(0)
    private var inbox by mutableStateOf(false)
    private var tabRefresh by mutableStateOf(false)
    private var focusTicket by mutableIntStateOf(0)
    private fun routeAlert(intent:Intent) {
        if(!intent.getBooleanExtra("notice",false))return
        val ref=intent.getLongExtra("ref",0L)
        focusOrder=0L
        focusTicket=0
        inbox=false
        when(intent.getStringExtra("page")){
            "orders"->{page=1;focusOrder=ref}
            "wallet"->page=2
            "support"->{page=3;focusTicket=ref.toInt()}
            else->inbox=true
        }
        intent.removeExtra("notice")
    }
    private var focusOrder by mutableLongStateOf(0L)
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
        tabRefresh=linked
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
    override fun onResume(){
        super.onResume()
        if(tabRefresh && linked && !busy){tabRefresh=false;runRequest("sync")}
    }
    private fun nativeGoogle(){
        if(busy)return
        busy=true
        status=""
        lifecycleScope.launch {
            try {
                val client=withContext(Dispatchers.IO){request("config").getString("client")}
                require(client.isNotBlank())
                val proof=hex(ByteArray(32).also { java.security.SecureRandom().nextBytes(it) })
                val option=com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption.Builder(client)
                    .setNonce(challenge(proof)).build()
                val req=androidx.credentials.GetCredentialRequest.Builder().addCredentialOption(option).build()
                val result=androidx.credentials.CredentialManager.create(this@MainActivity).getCredential(this@MainActivity,req)
                val id=com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.createFrom(result.credential.data).idToken
                busy=false
                runRequest("nativeGoogle",JSONObject().put("proof",proof).put("idToken",id).toString())
            }catch(e:CancellationException){throw e}
            catch(e:androidx.credentials.exceptions.GetCredentialCancellationException){
                busy=false
                status=t("Google sign-in did not finish. Try browser sign-in.","Google အကောင့်ဝင်ခြင်း မပြီးသေးပါ။ ဘရောက်ဇာဖြင့် ဝင်ပါ။")
            }
            catch(e:androidx.credentials.exceptions.GetCredentialException){
                busy=false
                google()
                status=t("Google chooser unavailable. Continue in your browser.","ဘရောက်ဇာတွင် ဆက်ဝင်ပါ။")
            }
            catch(e:Exception){busy=false;status=t("Google configuration unavailable. Try browser sign-in.","အောက်ရှိ ဘရောက်ဇာဖြင့် ဝင်ပါ။")}
        }
    }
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
        if(linked && intent.data==null) {routeAlert(intent);runRequest("sync")} else completeLogin(intent.data)
    }
    private fun clear() {
        page=0;focusTicket=0;focusOrder=0L;inbox=false;selected="";linked=false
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
    private fun runRequest(op:String, value:String?=null, saved:()->Unit={}) {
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
                        val login=op=="pair"||op=="google"||op=="nativeGoogle"
                        val orderAction=op in listOf("order","cancel","finish")
                        val changed=orderAction||op in listOf("deposit","ticket","reply")
                        if(changed){
                            saved()
                            if(orderAction){
                                focusOrder=if(op=="order")res.optLong("id") else 0L
                                page=1
                                inbox=false
                                selected=""
                                status=if(op=="order")t("Order placed","အော်ဒါတင်ပြီးပါပြီ") else t("Order updated","အော်ဒါ ပြင်ပြီးပါပြီ")
                            }else status=if(op=="deposit")t("Top-up submitted for review","စစ်ဆေးရန် ပို့ထားပါပြီ") else t("Message sent","ပို့ပြီးပါပြီ")
                        }
                        if(login){
                            prefs().edit().remove("pendingKey").remove("pendingCode").remove("proof").putString("key",res.getString("token")).apply()
                            pending=null
                            linked=true
                        }
                        val data=if(login||changed) withContext(Dispatchers.IO){request("sync")} else res
                        data.put("time",java.text.DateFormat.getDateTimeInstance(3,3).format(java.util.Date()))
                        snapshot=data
                        val cache=JSONObject(data.toString())
                        for(field in listOf("tickets","methods","email"))cache.remove(field)
                        prefs().edit().putString("snapshot",cache.toString()).apply()
                    }
                }
            } catch(e:Expired) {
                clear()
                status=t("Link your phone again.","ဖုန်းပြန်ချိတ်ပါ")
            } catch(e:CancellationException) { throw e }
            catch(e:Exception) {
                if(op in listOf("order","cancel","finish")){
                    val reason=(e as? OrderFailure)?.reason
                    status=when(reason){
                        "PRICE_CHANGED" -> t("Price changed. Refresh before buying.","ဈေးပြောင်းသွားပါပြီ။ ပြန်စစ်ပါ။")
                        "INSUFFICIENT_FUNDS" -> t("Please top up your wallet.","ငွေထပ်ဖြည့်ပါ။")
                        "PAUSED","ORDERS_DISABLED" -> t("Orders are paused.","ခေတ္တပိတ်ထားပါသည်။")
                        "NO_NUMBERS","UNAVAILABLE" -> t("Unavailable. Refresh the list.","စာရင်းပြန်စစ်ပါ။")
                        "REVIEW" -> t("Payment under review. Do not reorder.","စစ်ဆေးနေပါသည်။ ထပ်မဝယ်ပါနှင့်။")
                        "SMS_ALREADY_RECEIVED","CANCEL_NOT_ALLOWED","FINISH_NOT_ALLOWED" -> t("Status changed. Refresh orders.","အော်ဒါပြန်စစ်ပါ။")
                        else -> t("Check orders before trying again.","ထပ်မဝယ်မီ အော်ဒါကို စစ်ပါ။")
                    }
                    if(reason==null||reason=="REVIEW") {page=1;inbox=false;selected=""}
                    else if(reason=="PRICE_CHANGED"||reason=="UNAVAILABLE")selected=""
                    return@launch
                }
                if(op=="logout") { clear();status=t("Offline. Revoke this phone on the website.","ဝဘ်ဆိုက်တွင် ဖုန်းဖြုတ်ပါ");return@launch }
                if(op=="nativeGoogle"&&!linked){
                    val http=(e as? ApiFailure)?.status
                    if(http==428||http==401){
                        google()
                        status=if(http==428)t("Complete two-step verification in the browser.","ဘရောက်ဇာတွင် အတည်ပြုပါ။") else t("Google verification failed. Continue in your browser.","ဘရောက်ဇာဖြင့် ဆက်ဝင်ပါ။")
                    }else status=when(http){
                        403->t("Account unavailable. Please contact support.","အကူအညီ တောင်းပါ။")
                        429->t("Too many attempts. Wait 10 minutes.","၁၀ မိနစ် စောင့်ပါ။")
                        else->t("Google sign-in is unavailable. Use browser sign-in.","ဘရောက်ဇာဖြင့် ဝင်ပါ။")
                    }
                    return@launch
                }
                if(op in listOf("deposit","ticket","reply")){
                    status=when((e as? ApiFailure)?.status){
                        409->t("Duplicate transfer or closed ticket. Refresh first.","စာရင်းကို ပြန်စစ်ပါ။")
                        413->t("Choose a smaller receipt image.","ပုံသေးကို ရွေးပါ။")
                        422,400->t("Check your details and payment limits.","အချက်အလက်များ ပြန်စစ်ပါ။")
                        429->t("Please wait before trying again.","ခဏစောင့်ပါ။")
                        else->t("Check your history before resubmitting.","ထပ်မပို့မီ မှတ်တမ်းကို စစ်ပါ။")
                    }
                    return@launch
                }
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
        if(linked)routeAlert(intent)
        if(linked) runRequest("sync") else completeLogin(intent.data)
        setContent {
            MaterialTheme(colorScheme=if(isSystemInDarkTheme()) darkColorScheme(primary=Color(0xff80dbc4))
                else lightColorScheme(primary=Color(0xff006b59))) {
                Surface(Modifier.fillMaxSize()) { Screen() }
            }
        }
    }

    @Composable private fun Screen() {

        var fallback by remember { mutableStateOf(false) }
        var code by remember { mutableStateOf("") }

        Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().widthIn(max=960.dp).padding(horizontal=12.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                Image(androidx.compose.ui.res.painterResource(R.drawable.wordmark),"OTPMM",Modifier.size(132.dp,30.dp))
                Spacer(Modifier.weight(1f))
                if(linked){
                    TextButton(onClick={inbox=!inbox}){Text(t("Inbox","စာများ"))}
                    IconButton(onClick={runRequest(if(page==1)"refreshOrders" else "sync")},enabled=!busy){Icon(androidx.compose.ui.res.painterResource(R.drawable.refresh),t("Refresh","ပြန်စစ်ရန်"))}
                }
                TextButton(onClick={my=!my;prefs().edit().putBoolean("my",my).apply()}) { Text(if(my)"English" else "မြန်မာ") }
            }
            if(busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            if(status.isNotEmpty()) Text(status,Modifier.fillMaxWidth().clickable{status=""}.padding(8.dp),style=MaterialTheme.typography.bodyMedium)
            if(!linked) {
                Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(14.dp)) {
                    Spacer(Modifier.height(36.dp))
                    Text(t("Welcome to OTPMM","OTPMM မှ ကြိုဆိုပါတယ်"),style=MaterialTheme.typography.headlineMedium)
                    pending?.let { retryCode -> Button(onClick={runRequest("google",retryCode)},enabled=!busy){Text(t("Retry connection","ထပ်ချိတ်မည်"))} }
                    Button(onClick={nativeGoogle()},enabled=!busy,modifier=Modifier.fillMaxWidth()) { Text(t("Continue with Google","Google ဖြင့် ဝင်ရန်")) }
                    OutlinedButton(onClick={google()},enabled=!busy,modifier=Modifier.fillMaxWidth()){Text(t("Sign in with browser","ဘရောက်ဇာဖြင့် ဝင်မည်"))}
                    Text(t("Signing in replaces the previously connected phone.","ယခင်ချိတ်ထားသော ဖုန်းကို အစားထိုးပါမည်။"))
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
            val names=listOf(t("Home","ပင်မ"),t("Orders","အော်ဒါ"),t("Wallet","ငွေ"),t("Support","အကူအညီ"),t("Account","အကောင့်"))
            val icons=listOf(R.drawable.home,R.drawable.orders,R.drawable.wallet,R.drawable.support,R.drawable.account)
            fun change(i:Int){
                page=i;inbox=false;status=""
                if(i==1&&!busy){focusOrder=0;runRequest("refreshOrders")}
                if(i==0 && services.length()==0&&!busy) runRequest("services")
            }
            androidx.activity.compose.BackHandler(enabled=inbox||selected.isNotEmpty()||page!=0){
                if(inbox)inbox=false else if(page!=0)change(0) else selected=""
            }
            LaunchedEffect(linked,busy,page){
                if(!busy&&page==0&&services.length()==0&&!attempted){attempted=true;runRequest("services")}
            }
            BoxWithConstraints(Modifier.fillMaxSize()){
                val wide=maxWidth>=680.dp
                Row(Modifier.fillMaxSize()){
                    if(wide) NavigationRail {
                        names.forEachIndexed{i,n->NavigationRailItem(selected=page==i&&!inbox,onClick={change(i)},icon={Icon(androidx.compose.ui.res.painterResource(icons[i]),null)},label={Text(n)})}
                    }
                    Column(Modifier.weight(1f)){
                        Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal=4.dp)){
                            when {
                                inbox -> InboxView(snapshot,my){inbox=false}
                                page==0 -> Directory(snapshot,services,selected,countries,my,busy,{change(2)},{payload->runRequest("order",payload.toString())}){ id ->
                                    if(id==null) selected=""
                                    else if(id.isEmpty()) runRequest("services")
                                    else {
                                        val reload=selected==id
                                        selected=id
                                        countries=JSONArray(prefs().getString("countries"+id,"[]")!!)
                                        if(reload||countries.length()==0)runRequest("countries",id)
                                    }
                                }
                                page==1 -> OrdersView(snapshot,my,busy,focusOrder,{focusOrder=0L},{runRequest("refreshOrders")}){op,id->runRequest(op,JSONObject().put("id",id).toString())}
                                page==2 -> WalletView(snapshot,my,busy){data,done->runRequest("deposit",data.toString(),done)}
                                page==3 -> SupportView(snapshot,my,busy,focusTicket,{focusTicket=0}){op,data,done->runRequest(op,data.toString(),done)}
                                else -> Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(10.dp)){
                                    Heading(names[4])
                                    Text(snapshot.optString("email"))
                                    Row(verticalAlignment=Alignment.CenterVertically){
                                        Text(t("Push notifications","အသိပေးချက်များ"),Modifier.weight(1f))
                                        Switch(checked=alerts,enabled=!busy,onCheckedChange={
                                            if(!it)runRequest("push")
                                            else if(android.os.Build.VERSION.SDK_INT>=33)permission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                                            else registerPush()
                                        })
                                    }
                                    for((id,label) in listOf("saved" to t("Website bookmarks","ဝဘ်ဆိုက်တွင် သိမ်းထားသည်"),"security" to t("Security","လုံခြုံရေး"),"terms" to t("Terms","စည်းမျဉ်းများ"),"privacy" to t("Privacy","ကိုယ်ရေးလုံခြုံမှု"))){
                                        TextButton(onClick={open(id)}){Text(label+" ↗")}
                                    }
                                    Text(t("Your browser session stays signed in separately.","ဘရောက်ဇာမှ သီးခြားထွက်ပါ။"),style=MaterialTheme.typography.bodySmall)
                                    OutlinedButton(enabled=!busy,onClick={runRequest("logout")}){Text(t("Sign out","အကောင့်ထွက်ရန်"))}
                                }
                            }
                        }
                        if(!wide)NavigationBar(modifier=Modifier.height(68.dp),windowInsets=WindowInsets(0,0,0,0)){
                            names.forEachIndexed{i,n->NavigationBarItem(selected=page==i&&!inbox,onClick={change(i)},icon={Icon(androidx.compose.ui.res.painterResource(icons[i]),n)},label={Text(n,maxLines=1,style=MaterialTheme.typography.labelSmall)},alwaysShowLabel=this@BoxWithConstraints.maxWidth>=350.dp)}
                        }
                    }
                }
            }
        }
    }
    private var attempted=false
}
