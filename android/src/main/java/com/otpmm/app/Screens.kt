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
import androidx.lifecycle.repeatOnLifecycle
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
@Composable fun Directory(data:JSONObject,services:JSONArray,selected:String,countries:JSONArray,my:Boolean,busy:Boolean,wallet:()->Unit,buy:(JSONObject)->Unit,choose:(String?)->Unit){
    val ctx=LocalContext.current
    val colors=MaterialTheme.colorScheme
    var query by remember(selected){mutableStateOf("")}
    var country by remember(selected){mutableStateOf<JSONObject?>(null)}
    var favorites by remember{mutableStateOf(ctx.prefs().getStringSet("favorites",emptySet())?.toSet()?:emptySet())}
    var starred by remember{mutableStateOf(false)}
    val rows=if(selected.isEmpty())services else countries
    val filtered=remember(rows,query,starred,favorites,selected){
        (0 until rows.length()).mapNotNull{rows.optJSONObject(it)}.filter{
            it.optString("name").contains(query.trim(),true)&&(selected.isNotEmpty()||!starred||favorites.contains(it.optString("id")))
        }
    }
    val pick=country
    androidx.activity.compose.BackHandler(enabled=pick!=null){country=null}
    Column(Modifier.fillMaxSize(),verticalArrangement=Arrangement.spacedBy(6.dp)){
        Surface(onClick=wallet,shape=RoundedCornerShape(16.dp),color=Color(0xff006852),contentColor=Color.White){
            Row(Modifier.fillMaxWidth().padding(horizontal=15.dp,vertical=11.dp),verticalAlignment=Alignment.CenterVertically){
                Text(if(data.has("balance"))money(data.optLong("balance")) else "—",Modifier.weight(1f),fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleMedium)
                Text(lang(my,"+ Top up","+ ငွေဖြည့်"),style=MaterialTheme.typography.labelLarge)
            }
        }
        if(selected.isNotEmpty()){
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
                TextButton(onClick={choose(null)},enabled=!busy,modifier=Modifier.weight(1f)){
                    Text("‹  "+selected,maxLines=1,overflow=TextOverflow.Ellipsis)
                }
                Text("›",color=colors.outline)
                TextButton(onClick={country=null;query=""},enabled=pick!=null&&!busy,modifier=Modifier.weight(1f)){
                    Text(pick?.optString("name")?:lang(my,"Country","နိုင်ငံ"),maxLines=1,overflow=TextOverflow.Ellipsis)
                }
            }
        }
        if(pick!=null){
            CheckoutView(data,my,selected,pick,busy,wallet,buy)
        }else{
            Row(verticalAlignment=Alignment.CenterVertically){
                OutlinedTextField(query,{query=it},placeholder={Text(if(selected.isEmpty())lang(my,"Search services","ဝန်ဆောင်မှု ရှာရန်") else lang(my,"Search countries","နိုင်ငံ ရှာရန်"),maxLines=1)},modifier=Modifier.weight(1f),shape=RoundedCornerShape(16.dp),singleLine=true)
                if(selected.isEmpty())IconButton(onClick={starred=!starred}){Text(if(starred)"★" else "☆",style=MaterialTheme.typography.headlineSmall,color=colors.primary)}
                IconButton(enabled=!busy,onClick={choose(selected)}){Icon(androidx.compose.ui.res.painterResource(R.drawable.refresh),"Refresh listings")}
            }
            if(filtered.isEmpty()&&!busy)Text(lang(my,"No matches. Try refreshing.","မတွေ့ပါ။ ပြန်စစ်ပါ။"))
            key(selected,query,starred){
                androidx.compose.foundation.lazy.grid.LazyVerticalGrid(
                    columns=androidx.compose.foundation.lazy.grid.GridCells.Adaptive(280.dp),
                    modifier=Modifier.weight(1f),horizontalArrangement=Arrangement.spacedBy(12.dp)){
                    items(filtered.size){i->
                        val r=filtered[i]
                        val id=r.optString("id")
                        Column{
                            Row(Modifier.fillMaxWidth().heightIn(min=52.dp).clickable(enabled=!busy){
                                if(selected.isEmpty())choose(id) else country=r
                            }.padding(horizontal=4.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)){
                                Surface(shape=RoundedCornerShape(10.dp),color=colors.secondaryContainer){
                                    Box(Modifier.size(32.dp),contentAlignment=Alignment.Center){Text(r.optString("iso","").takeIf{it.length==2}?.uppercase()?:r.optString("name").take(1).uppercase(),fontWeight=FontWeight.SemiBold,style=MaterialTheme.typography.labelLarge)}
                                }
                                Text(r.optString("name"),Modifier.weight(1f),maxLines=2,overflow=TextOverflow.Ellipsis,style=MaterialTheme.typography.bodyMedium)
                                if(selected.isEmpty()){
                                    Text(r.optString("countries"),style=MaterialTheme.typography.labelSmall,color=colors.onSurfaceVariant)
                                    IconButton(onClick={
                                        favorites=if(id in favorites)favorites-id else favorites+id
                                        ctx.prefs().edit().putStringSet("favorites",favorites).apply()
                                    }){Text(if(id in favorites)"★" else "☆",color=colors.primary,style=MaterialTheme.typography.titleLarge)}
                                }else Text(money(r.optLong("price"))+"  ›",color=colors.primary,style=MaterialTheme.typography.labelLarge)
                            }
                            HorizontalDivider(color=colors.outlineVariant)
                        }
                    }
                }
            }
        }
    }
}

@Composable private fun CheckoutView(data:JSONObject,my:Boolean,service:String,country:JSONObject,busy:Boolean,wallet:()->Unit,buy:(JSONObject)->Unit){
    val ctx=LocalContext.current
    var offers by remember {mutableStateOf(emptyList<JSONObject>())}
    var chosen by remember {mutableStateOf<JSONObject?>(null)}
    var loading by remember{mutableStateOf(true)}
    var retry by remember{mutableIntStateOf(0)}
    var confirm by remember{mutableStateOf(false)}
    val colors=MaterialTheme.colorScheme
    LaunchedEffect(service,country,retry){
        loading=true;offers=emptyList();chosen=null
        try{
            val body=JSONObject().put("service",service).put("country",country.getString("id"))
            val result=withContext(Dispatchers.IO){ctx.request("operators",body.toString())}
            offers=result.rows("items").filter{it.optLong("price")>0&&it.optLong("stock")>0}.sortedBy{it.optLong("price")}
            chosen=offers.firstOrNull{it.optBoolean("recommended")}?:offers.firstOrNull()
        }catch(e:CancellationException){throw e}catch(_:Exception){offers=emptyList()}finally{loading=false}
    }
    val price=chosen?.optLong("price")?:0
    val balance=data.optLong("balance",0)
    val enabled=data.optBoolean("canOrder",false)
    val requestKey=remember(service,country,chosen,retry){UUID.randomUUID().toString()}
    Column(Modifier.fillMaxSize()){
        Row(verticalAlignment=Alignment.CenterVertically){
            Text(lang(my,"Choose operator","အော်ပရေတာ ရွေးရန်"),Modifier.weight(1f),style=MaterialTheme.typography.titleSmall)
            IconButton(enabled=!loading&&!busy,onClick={retry++}){Icon(androidx.compose.ui.res.painterResource(R.drawable.refresh),"Refresh prices")}
        }
        if(loading)LinearProgressIndicator(Modifier.fillMaxWidth())
        if(!loading&&offers.isEmpty()) Text(lang(my,"No offers available. Refresh or change country.","လက်ကျန်မရှိပါ။ နိုင်ငံပြောင်းပါ။"))
        androidx.compose.foundation.lazy.grid.LazyVerticalGrid(columns=androidx.compose.foundation.lazy.grid.GridCells.Adaptive(275.dp),
            modifier=Modifier.weight(1f),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
            items(offers.size){i->
                val row=offers[i]
                val checked=chosen==row
                Surface(onClick={chosen=row},enabled=!busy,color=if(checked)colors.primaryContainer else colors.surfaceVariant.copy(alpha=0.45f),shape=RoundedCornerShape(12.dp)){
                    Row(Modifier.fillMaxWidth().padding(12.dp),verticalAlignment=Alignment.CenterVertically){
                        Column(Modifier.weight(1f)){
                            Text((if(checked)"✓  " else "")+row.optString("name"),style=MaterialTheme.typography.bodyMedium,fontWeight=FontWeight.SemiBold)
                            Text(row.optString("stock")+lang(my," available"," ခု ရှိသည်"),style=MaterialTheme.typography.labelSmall)
                        }
                        Text(money(row.optLong("price")),style=MaterialTheme.typography.labelLarge)
                    }
                }
            }
        }
        Button(onClick={if(price>balance)wallet() else confirm=true},enabled=enabled&&!busy&&!loading&&chosen!=null,modifier=Modifier.fillMaxWidth().padding(vertical=6.dp).heightIn(min=50.dp),shape=RoundedCornerShape(15.dp)){
            Text(when{
                !enabled->lang(my,"Ordering unavailable","ခေတ္တပိတ်ထားပါသည်")
                price>balance->lang(my,"Top up • ","ငွေဖြည့်ရန် • ")+money(price-balance)
                price>0->lang(my,"Buy • ","ဝယ်ယူရန် • ")+money(price)
                else->lang(my,"Buy","ဝယ်ယူရန်")
            })
        }
    }
    if(confirm&&chosen!=null){
        AlertDialog(onDismissRequest={confirm=false},title={Text(lang(my,"Confirm purchase","ဝယ်ယူမည်"))},
            text={Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Text(service+" • "+country.optString("name")+" • "+chosen?.optString("name"))
                Text(money(price),fontWeight=FontWeight.Bold)
                Text(lang(my,"Balance after purchase: ","ဝယ်ပြီးလက်ကျန် ")+money(balance-price))
                Text(lang(my,"Use only for your own authorized account. Follow the service rules. Once an SMS arrives, the purchase is final. Refunds require confirmed cancellation or timeout without a message.","မိမိပိုင် အကောင့်အတွက်သာ သုံးပါ။ SMS ရောက်ပါက ငွေပြန်မအမ်းပါ။ SMS မရဘဲ ပယ်ဖျက်မှု သို့မဟုတ် သက်တမ်းကုန်မှု အတည်ပြုပြီးမှ ငွေပြန်အမ်းပါမည်။"),style=MaterialTheme.typography.bodySmall)
            }},
            dismissButton={TextButton(onClick={confirm=false}){Text(lang(my,"Back","နောက်သို့"))}},
            confirmButton={Button(enabled=!busy&&enabled&&balance>=price,onClick={
                confirm=false
                buy(JSONObject().put("service",service).put("country",country.getString("name")).put("operator",chosen!!.getString("id"))
                    .put("key",requestKey).put("amount",price).put("confirmed",true))
            }){Text(lang(my,"Confirm","အတည်ပြုမည်"))}})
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
@Composable fun OrdersView(data:JSONObject,my:Boolean,busy:Boolean,focus:Long,clearFocus:()->Unit,refresh:()->Unit,act:(String,Long)->Unit){
    val ctx=LocalContext.current
    var active by remember{mutableStateOf(true)}
    var selected by remember{mutableLongStateOf(0L)}
    var detail by remember{mutableStateOf<JSONObject?>(null)}
    var failure by remember{mutableStateOf(false)}
    var confirm by remember{mutableStateOf("")}
    val all=data.rows("orders")
    val rows=all.filter{(it.optString("state") in listOf("buying","waiting","review","received"))==active}
    LaunchedEffect(focus,data){
        if(focus>0 && all.any{it.optLong("id")==focus}){
            selected=focus
            active=all.first{it.optLong("id")==focus}.optString("state") in listOf("buying","waiting","review","received")
            clearFocus()
        }
    }
    LaunchedEffect(selected,data){
        detail=null;failure=false;confirm=""
        if(selected>0){
            try{
                val item=withContext(Dispatchers.IO){ctx.request("detail",JSONObject().put("id",selected).toString())}
                if(item.optLong("id")==selected)detail=item
            }catch(e:CancellationException){throw e}catch(_:Exception){failure=true}
        }
    }
    val currentWaiting=rememberUpdatedState(!busy&&confirm.isEmpty()&&all.any{it.optLong("id")==selected&&it.optString("state")=="waiting"})
    val lifecycle=androidx.lifecycle.compose.LocalLifecycleOwner.current
    LaunchedEffect(active,lifecycle,selected){
        lifecycle.lifecycle.repeatOnLifecycle(androidx.lifecycle.Lifecycle.State.STARTED){
            if(active&&selected>0)while(isActive){
                delay(10000)
                if(currentWaiting.value)refresh()
            }
        }
    }
    Column(Modifier.fillMaxSize()){
    Row(horizontalArrangement=Arrangement.spacedBy(6.dp),verticalAlignment=Alignment.CenterVertically){
        FilterChip(active,{active=true;selected=0},{Text(lang(my,"Active","လက်ရှိ"))})
        FilterChip(!active,{active=false;selected=0},{Text(lang(my,"History","မှတ်တမ်း"))})
        Spacer(Modifier.weight(1f))
        TextButton(enabled=!busy,onClick=refresh){Text(lang(my,"Refresh","ပြန်စစ်ရန်"))}
    }
    LazyColumn(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(8.dp)){
        if(rows.isEmpty())item{Text(lang(my,"No orders in this view","အော်ဒါမရှိပါ"),style=MaterialTheme.typography.bodyMedium)}
        items(rows,key={it.getLong("id")}){row->
            val id=row.getLong("id")
            val state=row.optString("state")
            val expanded=selected==id
            val title=row.optString("service")+" · "+row.optString("country")
            val label=when(state){
                "waiting"->lang(my,"Waiting","စောင့်ဆိုင်းနေသည်")
                "received"->lang(my,"Received","ရရှိပြီး")
                "completed"->lang(my,"Complete","ပြီးပြီ")
                "refunded"->lang(my,"Refunded","ငွေပြန်အမ်းပြီး")
                "review"->lang(my,"Under review","စစ်ဆေးနေသည်")
                else->state
            }
            Card(Modifier.fillMaxWidth(),shape=RoundedCornerShape(16.dp),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surfaceVariant.copy(alpha=0.45f))){
                Column(Modifier.fillMaxWidth().clickable{selected=if(expanded)0 else id}.padding(14.dp)){
                    Row(verticalAlignment=Alignment.CenterVertically){
                        Text(title,Modifier.weight(1f),style=MaterialTheme.typography.titleSmall)
                        Text(money(row.optLong("amount")),style=MaterialTheme.typography.labelLarge)
                    }
                    Spacer(Modifier.height(5.dp))
                    Row(verticalAlignment=Alignment.CenterVertically){
                        Text("#"+id+" • "+row.date(),Modifier.weight(1f),style=MaterialTheme.typography.bodySmall)
                        Text(label+if(expanded)"  −" else "  +",style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.primary)
                    }
                }
                if(expanded){
                    Column(Modifier.padding(start=14.dp,end=14.dp,bottom=10.dp),verticalArrangement=Arrangement.spacedBy(7.dp)){
                        HorizontalDivider()
                        if(failure)Text(lang(my,"Refresh to load details.","ပြန်စစ်ပါ။"))
                        else if(detail?.optLong("id")!=id)LinearProgressIndicator()
                        else{
                            val info=detail!!
                            val phone=info.optString("phone")
                            if(phone.isNotBlank())androidx.compose.foundation.text.selection.SelectionContainer {Text(phone,style=MaterialTheme.typography.titleMedium)}
                            val messages=info.optJSONArray("messages")
                            for(i in 0 until (messages?.length()?:0))Text(messages!!.optString(i),style=MaterialTheme.typography.bodyLarge)
                            if(state=="waiting") Text(lang(my,"Checks while open. Never share a code.","ဖွင့်ထားစဉ် စစ်ဆေးပါမည်။ ကုဒ်ကို မျှဝေခြင်းမပြုပါနှင့်။"),style=MaterialTheme.typography.bodySmall)
                            if(state=="waiting"||state=="received")OutlinedButton(enabled=!busy,onClick={confirm=if(state=="waiting")"cancel" else "finish"}){
                                Text(if(state=="waiting")lang(my,"Cancel order","အော်ဒါပယ်ဖျက်ရန်") else lang(my,"Finish order","အပြီးသတ်ရန်"))
                            }
                        }
                    }
                }
            }
        }
    }
    }
    if(confirm.isNotEmpty())AlertDialog(onDismissRequest={confirm=""},title={Text(if(confirm=="cancel")lang(my,"Cancel order?","ပယ်ဖျက်မလား") else lang(my,"Finish order?","အပြီးသတ်မလား"))},
        text={Text(lang(my,"Order #","အော်ဒါ #")+selected+lang(my," • Refunds depend on confirmed status."," • အခြေအနေ အတည်ပြုပြီးမှ ငွေပြန်အမ်းပါမည်။"))},
        confirmButton={Button(enabled=!busy,onClick={act(confirm,selected);confirm=""}){Text(lang(my,"Confirm","အတည်ပြုမည်"))}},
        dismissButton={TextButton(onClick={confirm=""}){Text(lang(my,"Back","နောက်သို့"))}})
}
@Composable fun SupportView(data:JSONObject,my:Boolean,busy:Boolean,focus:Int,clearFocus:()->Unit,send:(String,JSONObject,()->Unit)->Unit){
    var selected by remember{mutableIntStateOf(0)}
    val tickets=data.rows("tickets")
    LaunchedEffect(focus,data){
        if(focus>0&&tickets.any{it.optInt("id")==focus}){selected=focus;clearFocus()}
    }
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
    val method=if(methodId.isEmpty())methods.firstOrNull() else methods.find{it.optString("version")==methodId}
    var form by remember{mutableStateOf(false)}
    var amount by remember{mutableStateOf("")}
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
        item{
            if(!form)Balance(data,my){form=true}
            else Row(verticalAlignment=Alignment.CenterVertically){
                Text(lang(my,"Top up","ငွေဖြည့်ရန်"),Modifier.weight(1f),style=MaterialTheme.typography.titleMedium)
                TextButton(onClick={form=false}){Text(lang(my,"Close","ပိတ်မည်"))}
            }
        }
        if(form && method==null)item{Text(lang(my,"No payment methods available. Refresh when online.","ငွေဖြည့်ရန် မရနိုင်သေးပါ။ ပြန်စစ်ပါ။"))}
        if(form && method!=null)item{
            Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
                Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                    methods.forEach{r->FilterChip(method==r,{methodId=r.optString("version");image="";issue=false},{Text(r.optString("name"))},enabled=!busy&&!processing)}
                }
                val min=method.getLong("min")
                val max=method.getLong("max")
                val valid=(amount.toLongOrNull()?:0L) in min..max && image.isNotBlank() && data.optBoolean("receipts")
                Card(Modifier.fillMaxWidth()){
                    Column(Modifier.padding(14.dp)){
                        Text(method.optString("recipient"))
                        androidx.compose.foundation.text.selection.SelectionContainer { Text(method.optString("account"),fontWeight=FontWeight.Bold) }
                        Text(method.optString("note"),style=MaterialTheme.typography.bodySmall)
                        Text(money(min)+" – "+money(max),style=MaterialTheme.typography.labelMedium)
                    }
                }
                OutlinedTextField(amount,{amount=it.filter{c->c in '0'..'9'}.take(7)},label={Text(lang(my,"Amount (MMK)","ငွေပမာဏ (ကျပ်)"))},modifier=Modifier.fillMaxWidth(),singleLine=true,enabled=!busy,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
                if(!data.optBoolean("receipts"))Text(lang(my,"Screenshot uploads unavailable. Please wait before transferring.","ပြေစာတင်၍ မရသေးပါ။ ငွေမလွှဲပါနှင့်။"))
                else{
                    Text(lang(my,"Payment screenshot (required)","ငွေလွှဲပြေစာပုံ ထည့်ရန် လိုအပ်ပါသည်"),style=MaterialTheme.typography.labelLarge)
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
                    if(image.isNotBlank())TextButton(enabled=!busy,onClick={image=""}){Text(lang(my,"Receipt attached • Remove","ပြေစာထည့်ပြီး • ဖယ်ရန်"))}
                }
                Text(lang(my,"Transfer first. Your balance updates after admin approval.","ငွေအရင်လွှဲပါ။ အတည်ပြုပြီးမှ လက်ကျန်ငွေ တိုးပါမည်။"),style=MaterialTheme.typography.bodySmall)
                Button(modifier=Modifier.fillMaxWidth(),enabled=valid&&!busy&&!processing&&!issue,onClick={
                    val body=JSONObject().put("version",method.getString("version")).put("amount",amount.toInt()).put("image",image)
                    submit(body){form=false;amount="";image=""}
                }){Text(lang(my,"Submit for review","စစ်ဆေးရန် ပို့မည်"))}
            }
        }
        if(!form){
        item{Heading(lang(my,"Top-up requests","ငွေဖြည့်မှတ်တမ်း"))}
        items(data.rows("deposits")){Line("#"+it.optString("id")+" • "+it.optString("state"),it.date(),money(it.optLong("amount")))}
        item{Heading(lang(my,"Transactions","ငွေစာရင်း"))}
        items(data.rows("ledger")){Line(it.optString("reason"),it.date(),money(it.optLong("amount")))}
        }
    }
}
