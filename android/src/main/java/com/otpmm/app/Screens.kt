package com.otpmm.app

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import kotlinx.coroutines.*
import org.json.*
import java.io.*
import java.util.UUID

private fun lang(my:Boolean,en:String,mm:String)=if(my)mm else en
private fun JSONObject.rows(key:String):List<JSONObject>{
    val rows=optJSONArray(key)?:return emptyList()
    return (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
}
private fun money(n:Long)="%,d MMK".format(java.util.Locale.US,n)
private fun JSONObject.date()=runCatching {
    val instant=java.time.OffsetDateTime.parse(getString("created"))
    instant.atZoneSameInstant(java.time.ZoneId.of("Asia/Yangon")).format(java.time.format.DateTimeFormatter.ofPattern("d MMM • HH:mm"))
}.getOrDefault("")
@Composable fun Heading(text:String){
    Text(text,Modifier.padding(vertical=10.dp),style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.Bold)
}
@Composable private fun Line(title:String,sub:String,end:String=""){
    Row(Modifier.fillMaxWidth().padding(vertical=11.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
        Column(Modifier.weight(1f)){
            Text(title,style=MaterialTheme.typography.bodyMedium,fontWeight=FontWeight.Medium)
            if(sub.isNotBlank())Text(sub,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if(end.isNotBlank())Text(end,color=MaterialTheme.colorScheme.primary,style=MaterialTheme.typography.labelLarge)
    }
    HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
}
@Composable private fun Balance(data:JSONObject,my:Boolean,onClick:()->Unit){
    Card(onClick=onClick,modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(20.dp),colors=CardDefaults.cardColors(containerColor=Color(0xff006852),contentColor=Color.White)){
        Row(Modifier.padding(18.dp),verticalAlignment=Alignment.CenterVertically){
            Column(Modifier.weight(1f)){
                Text(lang(my,"Wallet balance","လက်ကျန်ငွေ"),style=MaterialTheme.typography.labelLarge)
                Text(if(data.has("balance"))money(data.optLong("balance")) else "—",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold)
                Text(data.optString("time"),style=MaterialTheme.typography.labelSmall)
            }
            Text(lang(my,"Top up  ›","ငွေဖြည့်  ›"),fontWeight=FontWeight.SemiBold)
        }
    }
}
@Composable fun Directory(data:JSONObject,services:JSONArray,selected:String,countries:JSONArray,my:Boolean,busy:Boolean,wallet:()->Unit,store:()->Unit,choose:(String?)->Unit){
    var query by remember(selected){mutableStateOf("")}
    val rows=if(selected.isEmpty())services else countries
    val filtered=remember(rows,query){
        (0 until rows.length()).mapNotNull{rows.optJSONObject(it)}.filter{it.optString("name").contains(query.trim(),true)}
    }
    val scroll=rememberLazyListState()
    LaunchedEffect(selected,query){scroll.scrollToItem(0)}
    LazyColumn(state=scroll,verticalArrangement=Arrangement.spacedBy(4.dp)){
        item{Balance(data,my,wallet)}
        item{
            Row(verticalAlignment=Alignment.CenterVertically){
                Box(Modifier.weight(1f)){
                    if(selected.isEmpty())Heading(lang(my,"Services","ဝန်ဆောင်မှုများ"))
                    else TextButton(onClick={choose(null)}){Text("‹  "+selected)}
                }
                TextButton(onClick=store){Text(lang(my,"Open store ↗","ဆိုင်ဖွင့်ရန် ↗"))}
                IconButton(enabled=!busy,onClick={choose(selected)}){Icon(androidx.compose.ui.res.painterResource(R.drawable.refresh),"Reload")}
            }
            OutlinedTextField(query,{query=it},placeholder={Text(if(selected.isEmpty())lang(my,"Search services","ဝန်ဆောင်မှု ရှာရန်") else lang(my,"Search countries","နိုင်ငံ ရှာရန်"))},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(16.dp),singleLine=true)
            Text(lang(my,"Cached listings • Refresh for current availability","သိမ်းထားသောစာရင်း • ပြန်စစ်နိုင်သည်"),style=MaterialTheme.typography.labelSmall,modifier=Modifier.padding(vertical=6.dp))
        }
        if(filtered.isEmpty()&&!busy)item{Text(lang(my,"No matches. Try refreshing.","မတွေ့ပါ။ ပြန်စစ်ပါ။"))}
        items(filtered){row->
            Row(Modifier.fillMaxWidth().clickable(enabled=!busy&&selected.isEmpty()){choose(row.getString("id"))}.padding(vertical=8.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
                Surface(shape=RoundedCornerShape(10.dp),color=MaterialTheme.colorScheme.secondaryContainer){
                    Box(Modifier.size(36.dp),contentAlignment=Alignment.Center){Text(row.optString("iso","").takeIf{it.length==2}?.uppercase()?:row.optString("name").take(1).uppercase(),fontWeight=FontWeight.Bold)}
                }
                Text(row.optString("name"),Modifier.weight(1f),maxLines=2,overflow=TextOverflow.Ellipsis)
                Text(if(selected.isEmpty())row.optString("countries")+"  ›" else money(row.optLong("price")),style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.primary)
            }
        }
    }
}
@Composable fun InboxView(data:JSONObject,my:Boolean,back:()->Unit){
    val rows=data.rows("inbox")
    LazyColumn{
        item{TextButton(onClick=back){Text(lang(my,"‹  Back","‹  နောက်သို့"))};Heading(lang(my,"Notifications","အသိပေးချက်များ"))}
        if(rows.isEmpty())item{Text(lang(my,"No notifications yet","အသိပေးချက် မရှိသေးပါ"))}
        items(rows){Line(it.optString("body"),it.date())}
    }
}
@Composable fun OrdersView(data:JSONObject,my:Boolean,open:()->Unit){
    var active by remember {mutableStateOf(true)}
    val rows=data.rows("orders").filter{(it.optString("state") in listOf("buying","waiting","review","received"))==active}
    LazyColumn{
        item{
            Heading(lang(my,"Orders","အော်ဒါများ"))
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                FilterChip(active,{active=true},{Text(lang(my,"Active","လက်ရှိ"))})
                FilterChip(!active,{active=false},{Text(lang(my,"History","မှတ်တမ်း"))})
            }
            TextButton(onClick=open){Text(lang(my,"Manage orders on OTPMM ↗","အော်ဒါများ စီမံရန် ↗"))}
        }
        if(rows.isEmpty())item{Text(lang(my,"No orders in this view","အော်ဒါမရှိပါ"))}
        items(rows){ row->
            Line("#"+row.optString("id")+"  "+row.optString("service")+" · "+row.optString("country"),row.optString("state")+" • "+row.date(),money(row.optLong("amount")))
        }
    }
}
@Composable fun SupportView(data:JSONObject,my:Boolean,busy:Boolean,send:(String,JSONObject,()->Unit)->Unit){
    var selected by remember{mutableIntStateOf(0)}
    val tickets=data.rows("tickets")
    val ticket=tickets.find{it.optInt("id")==selected}
    var text by remember(selected){mutableStateOf("")}
    val uuid=remember(text,selected){UUID.randomUUID().toString()}
    Column(Modifier.fillMaxSize()){
        Heading(lang(my,"Support","အကူအညီ"))
        if(ticket!=null)TextButton(onClick={selected=0}){Text("‹  #"+ticket.optString("id"))}
        LazyColumn(Modifier.weight(1f)){
            if(ticket==null){
                if(tickets.isEmpty())item{Text(lang(my,"Send a message to start a conversation.","စတင်ရန် စာပို့ပါ။"))}
                items(tickets){r->Box(Modifier.clickable{selected=r.optInt("id")}){Line(r.optString("title"),r.date(),r.optString("state"))}}
            }else{
                item{Line(ticket.optString("title"),ticket.date())}
                items(ticket.rows("messages")){msg->
                    val staff=msg.optBoolean("staff")
                    Row(Modifier.fillMaxWidth().padding(vertical=5.dp),horizontalArrangement=if(staff)Arrangement.Start else Arrangement.End){
                        Surface(shape=RoundedCornerShape(14.dp),color=if(staff)MaterialTheme.colorScheme.surfaceVariant else MaterialTheme.colorScheme.primaryContainer){
                            Column(Modifier.widthIn(max=300.dp).padding(12.dp)){
                                Text(msg.optString("body"))
                                Text((if(staff)"OTPMM • " else "")+msg.date(),style=MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }
        }
        if(ticket==null||ticket.optString("state")=="open"){
            Row(verticalAlignment=Alignment.CenterVertically){
                OutlinedTextField(text,{text=it.take(500)},modifier=Modifier.weight(1f),enabled=!busy,maxLines=4,placeholder={Text(if(ticket==null)lang(my,"New request","စာအသစ်") else lang(my,"Reply","ပြန်စာ"))})
                TextButton(enabled=!busy&&text.isNotBlank(),onClick={
                    send(if(ticket==null)"ticket" else "reply",JSONObject().put("text",text).put("ticket",selected).put("request",uuid)){text=""}
                }){Text(lang(my,"Send","ပို့ရန်"))}
            }
        }
    }
}

private fun receipt(context:android.content.Context,uri:android.net.Uri):String {
    val resolver=context.contentResolver
    val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
    resolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,bounds)}
    require(bounds.outWidth>0 && bounds.outHeight>0)
    var sample=1
    while(maxOf(bounds.outWidth,bounds.outHeight)/sample>2048)sample*=2
    val opts=BitmapFactory.Options().apply{inSampleSize=sample}
    val image=requireNotNull(resolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,opts)})
    try{
        for(q in listOf(88,76,62,48)){
            val out=ByteArrayOutputStream()
            check(image.compress(Bitmap.CompressFormat.JPEG,q,out))
            if(out.size()<=800000)return android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP)
        }
        error("Large receipt")
    }finally{image.recycle()}
}
@Composable fun WalletView(data:JSONObject,my:Boolean,busy:Boolean,submit:(JSONObject,()->Unit)->Unit){
    val context=LocalContext.current
    val scope=rememberCoroutineScope()
    val methods=data.rows("methods")
    var methodId by remember{mutableStateOf("")}
    val method=methods.find{it.optString("version")==methodId}?:methods.firstOrNull()
    var form by remember{mutableStateOf(false)}
    var amount by remember{mutableStateOf("")}
    var ref by remember{mutableStateOf("")}
    var image by remember{mutableStateOf("")}
    var processing by remember{mutableStateOf(false)}
    var issue by remember{mutableStateOf(false)}
    val cameraFile=remember{File(context.cacheDir,"receipts/capture.jpg")}
    fun attach(uri:android.net.Uri){
        processing=true;image="";issue=false
        scope.launch{
            try{image=withContext(Dispatchers.IO){receipt(context,uri)}}
            catch(e:Exception){issue=true}
            finally{processing=false;cameraFile.delete()}
        }
    }
    val pick=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->if(uri!=null)attach(uri)}
    val camera=rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()){ok->
        if(ok)attach(android.net.Uri.fromFile(cameraFile)) else cameraFile.delete()
    }
    LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){
        item{Balance(data,my){form=!form}}
        item{TextButton(onClick={form=!form}){Text(if(form)lang(my,"Hide form","ပိတ်မည်") else lang(my,"Add funds","ငွေဖြည့်ရန်"))}}
        if(form && method==null)item{Text(lang(my,"No payment methods available. Refresh when online.","ငွေဖြည့်ရန် မရနိုင်သေးပါ။ ပြန်စစ်ပါ။"))}
        if(form && method!=null)item{
            Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
                Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                    methods.forEach{r->FilterChip(method==r,{methodId=r.optString("version")},{Text(r.optString("name"))},enabled=!busy)}
                }
                val min=method.getLong("min")
                val max=method.getLong("max")
                val valid=(amount.toLongOrNull()?:0L) in min..max && Regex("[A-Za-z0-9_-]{5,40}").matches(ref)
                Card(Modifier.fillMaxWidth()){
                    Column(Modifier.padding(14.dp)){
                        Text(method.optString("recipient"))
                        androidx.compose.foundation.text.selection.SelectionContainer { Text(method.optString("account"),fontWeight=FontWeight.Bold) }
                        Text(method.optString("note"),style=MaterialTheme.typography.bodySmall)
                        Text(money(min)+" – "+money(max),style=MaterialTheme.typography.labelMedium)
                    }
                }
                OutlinedTextField(amount,{amount=it.filter{c->c in '0'..'9'}.take(7)},label={Text(lang(my,"Amount (MMK)","ငွေပမာဏ (ကျပ်)"))},modifier=Modifier.fillMaxWidth(),singleLine=true,enabled=!busy,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
                OutlinedTextField(ref,{ref=it.trim().take(40)},label={Text(lang(my,"Transaction ID","ငွေလွှဲအမှတ်"))},modifier=Modifier.fillMaxWidth(),singleLine=true,enabled=!busy)
                if(data.optBoolean("receipts")){
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        OutlinedButton(enabled=!busy&&!processing,onClick={runCatching{pick.launch("image/*")}.onFailure{issue=true}}){Text(lang(my,"Gallery","ပုံရွေးရန်"))}
                        OutlinedButton(enabled=!busy&&!processing,onClick={
                            runCatching{
                                cameraFile.parentFile?.mkdirs()
                                camera.launch(androidx.core.content.FileProvider.getUriForFile(context,"com.otpmm.app.receipts",cameraFile))
                            }.onFailure{issue=true}
                        }){Text(lang(my,"Camera","ကင်မရာ"))}
                    }
                    if(processing)LinearProgressIndicator()
                    if(issue)Text(lang(my,"Choose a smaller picture.","ပုံသေး ရွေးပါ။"))
                    if(image.isNotBlank())TextButton(onClick={image=""}){Text(lang(my,"Receipt attached • Remove","ပြေစာထည့်ပြီး • ဖယ်ရန်"))}
                }
                Text(lang(my,"Transfer first. Your balance updates after admin approval.","ငွေအရင်လွှဲပါ။ အတည်ပြုပြီးမှ လက်ကျန်ငွေ တိုးပါမည်။"),style=MaterialTheme.typography.bodySmall)
                Button(modifier=Modifier.fillMaxWidth(),enabled=valid&&!busy&&!processing&&!issue,onClick={
                    val body=JSONObject().put("version",method.getString("version")).put("text",ref).put("amount",amount.toInt()).put("image",image)
                    submit(body){form=false;ref="";amount="";image=""}
                }){Text(lang(my,"Submit for review","စစ်ဆေးရန် ပို့မည်"))}
            }
        }
        item{Heading(lang(my,"Top-up requests","ငွေဖြည့်မှတ်တမ်း"))}
        items(data.rows("deposits")){Line("#"+it.optString("id")+" • "+it.optString("state"),it.date(),money(it.optLong("amount")))}
        item{Heading(lang(my,"Transactions","ငွေစာရင်း"))}
        items(data.rows("ledger")){Line(it.optString("reason"),it.date(),money(it.optLong("amount")))}
    }
}
