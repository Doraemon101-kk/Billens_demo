const $=q=>document.querySelector(q), section=$('section'), dialog=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(n,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>'
let books,platform='tb'
const storeName=()=>platform==='tb'?'淘宝':'京东'
function platformPicker(){
 return '<label class="picker"><select aria-label="切换平台" data-key="platform">'+['tb','jd'].map(k=>'<option value="'+k+'" '+(platform===k?'selected':'')+'>'+(k==='tb'?'淘宝':'京东')+'</option>').join('')+'</select>'+icon('ChevronDown',14)+'</label>'
}
function activate(k){
 platform=k;data=books[k]
 document.title='花迹 · Billens — '+storeName()
 document.body.classList.toggle('tb',k==='tb')
 year='';period='month';go(0)
}
async function choose(k){
 activate(k)
 try{if((await api('select/'+k,'POST')).saved)return}catch{}
 note('平台已切换，未能保存偏好')
}
const pages=['消费总览','订单明细','消费洞察','账单管理'],navIcons=['LayoutDashboard','ReceiptText','ChartNoAxesCombined','FolderOpen']
const kinds=[
 ['图书学习','BookOpen','#fa4736',/民族国家|哲人石|大学物理|图书|书店|词典|字典|辞典|试卷|卷|考研|高中|数学|高考|字帖|圆锥曲线|编码：|拓荒者|中流崩坏|人间词话|词传|汉字|月刊|教育|读书|正版|包邮】桃花/],
 ['餐饮食品','Utensils','#ff9f42',/鸡胸肉|百醇|百奇|粉面菜蛋|炒饭|米粉|杨枝甘露|饺子|牛肉粉|鸡排|鸡爪|红提|奥利奥|好丽友|咖啡|酸奶|零食|饼干|牛奶|水果|茶饮|巧克力|面包|火锅|饮料/],
 ['珠宝配饰','Gem','#9271f6',/珠宝|黄金|项链|耳环|首饰|手链|戒指/],
 ['生活日用','House','#27b8a2',/电脑椅|挂架|置物架|挂钩|粘钩|洞洞板|枕套|花露水|吸油纸|棉签|仿真花|拖把|梳子|衣架|眼镜布|除湿|干燥剂|日用|欧诗漫|洁面|纸巾|清洁|洗衣|牙膏|洗发|护肤|毛巾|收纳|体脂秤|桌面|支架/],
 ['医疗健康','HeartPulse','#538bf4',/创口贴|医药|药房|滴眼液|口罩|医疗|维生素|胶囊/],
 ['文具办公','PencilRuler','#ea73aa',/订书机|书签|草稿|便签|便利贴|尺子|削笔刀|折纸|贺卡|秀丽笔|卷笔刀|文具|晨光|文件|书立|中性笔|风琴包|笔记本纸/],
 ['玩具礼品','Gamepad2','#41b6db',/挂件|摆件|盲盒|周边|毛绒|卡套|贴纸|礼物|雕像|玩具|积木|礼品|手办|模型/],
 ['数码电器','Smartphone','#5874c6',/iQOO|vivo|电池|手机|数码|平板|电脑|键盘|耳机|充电|显卡|硬盘|电器|显示器/],
 ['服饰鞋包','Shirt','#ce8a60',/鞋垫|袜子|军训袜|运动鞋|服饰|上衣|长裤|羽绒|短袖|背包/],
 ['会员服务','BadgeCheck','#8098b1',/省钱卡|省省卡|会员|权益|充值/],
 ['其他','Package','#a6afc1',/.*/]]
const kind=o=>kinds.find(k=>k[3].test(o.items[0].title+' '+o.shop))
let data={orders:[],sources:[]},page=0,year='',period='month',masked=false,filters={},offset=0,timer
const size=15,sum=a=>a.reduce((n,o)=>n+o.cents,0),qty=a=>a.reduce((n,o)=>n+o.items.reduce((v,i)=>v+i.qty,0),0)
const num=n=>masked?'••••':(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const cash=n=>'¥'+num(n), valid=o=>!/(取消|关闭|未支付|待付款|等待付款|全额退款|已退款|交易失败|待支付)/.test(o.status)
const listed=()=>data.orders.filter(o=>o.date.startsWith(year)),live=()=>listed().filter(valid)
const unique=a=>Array.from(new Set(a.filter(Boolean)))
function group(a,fn){
 let m=new Map()
 for(const o of a){let k=fn(o);if(!m.has(k))m.set(k,[]);m.get(k).push(o)}
 return [...m].map(([name,rows])=>({name,rows,n:sum(rows)})).sort((a,b)=>b.n-a.n)
}
function note(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',2200)}
function select(key,values,label,value='',cal=false){
 return '<label class="select">'+(cal?icon('CalendarDays',16):'')+'<select aria-label="'+label+'" data-key="'+key+'">'+[[ '',label],...values.map(v=>[v,v+(key==='year'?' 年':'')])].map(([k,v])=>'<option value="'+esc(k)+'" '+(value===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'+icon('ChevronDown',15)+'</label>'
}
function drill(key,v,inside,cls='link'){return '<button class="'+cls+'" data-filter="'+key+'" data-val="'+esc(v)+'">'+inside+'</button>'}
function go(p,key='',v=''){
 page=p;filters=key?{[key]:v}:{};offset=0;dialog.close();render();window.scrollTo(0,0)
}
function render(){
 let years=unique(data.orders.map(o=>o.date.slice(0,4)))
 if(!years.includes(year))year=''
 const all=listed(),a=all.filter(valid),bad=data.sources.filter(f=>f.error)
 $('aside').innerHTML='<div class="logo"><div class="mark">'+icon('ShoppingBag',25)+'</div><div>花迹<small>BILLENS</small></div></div><div class="group">我的账本</div>'+pages.map((n,i)=>(i===3?'<div class="group">数据</div>':'')+'<button class="nav '+(page===i?'active':'')+'" title="'+n+'" onclick="go('+i+')">'+icon(navIcons[i],20)+'<span>'+n+'</span></button>').join('')+'<button class="sync" onclick="go(3)"><i class="dot" '+(bad.length?'style="background:orange"':'')+'></i><div>'+(bad.length?'部分文件异常':'本地账单')+'<small>'+data.sources.length+' 份账单 · '+data.orders.length+' 笔订单</small></div></button>'
 decorate()
 $('header').innerHTML='<div><h1>'+pages[page]+'</h1><div class="subtitle">'+(page===3?'账单分析 / 数据':all.length?all.at(-1).date.slice(0,10).replaceAll('-','.')+' &nbsp;—&nbsp; '+all[0].date.slice(0,10).replaceAll('-','.'): '暂无订单')+'</div></div><div class="flex">'+platformPicker()+(page!==3?select('year',years,'全部年份',year,true)+'<button class="btn dark" onclick="download()">'+icon('Download',16)+'<span>导出明细</span></button>':'<button class="btn dark" onclick="folder()">'+icon('FolderOpen')+'打开目录</button>')+'</div>'
 $('header').insertAdjacentHTML('beforeend',creditLine())
 $('#warn').textContent=bad.map(f=>f.name+' '+f.error).join(' · ')
 if(page===3){files();section.insertAdjacentHTML('beforeend','<button class="btn space" onclick="aboutApp()">关于花迹　v'+esc(books.version)+icon('ChevronRight',14)+'</button>');return}
 if(!all.length){section.innerHTML='<div class="card empty">还没有订单，放入 '+platform+'_年份.xlsx 后重新打开应用。<button class="btn space" style="margin-inline:auto" onclick="folder()">打开数据目录</button></div>';return}
 if(page===1)return details()
 if(page===2)return insights(a)
 section.innerHTML='<div class="grid"><article class="hero">'+(platform==='tb'?$('#art').innerHTML.replace('>JD<','>淘<').replace('109 171','117 171').replace('fill="#fa3926"','fill="#ff6500"'):$('#art').innerHTML)+'<div><button onclick="masked=!masked;render()">累计实付（元）'+icon(masked?'EyeOff':'Eye',17)+'</button><div class="money"><span>¥</span>'+num(sum(a))+'</div></div><div class="metrics">'+[['有效订单',a.length+' 笔'],['商品件数',qty(a)+' 件'],['平均每单',a.length?cash(sum(a)/a.length):'—']].map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div></article>'+category(a)+'<article class="card"><div class="row"><h2>消费趋势</h2><div class="seg">'+(year?['month','day']:['month','year']).map(v=>'<button class="'+(period===v?'chosen':'')+'" onclick="period=\''+v+'\';render()">'+({month:'按月',year:'按年',day:'按日'})[v]+'</button>').join('')+'</div></div><div class="chart"></div></article><article class="card"><div class="row"><h2>店铺排行</h2><button class="link" onclick="go(2)">全部'+icon('ChevronRight',15)+'</button></div>'+ranks(a,'shop',5)+'</article><article class="card span"><div class="row"><h2>最近订单</h2><button class="link" onclick="go(1)">查看全部'+icon('ChevronRight',15)+'</button></div>'+table(all.slice(0,5))+'</article></div>'
 heroDecor();plot()
}
const blank='<div class="empty">暂无匹配订单</div>'
function category(a){
 let g=group(a,o=>o.cat),total=sum(a),acc=0
 const count=g.length
 if(count>5)g=[...g.slice(0,4),{name:'其余分类',n:g.slice(4).reduce((n,g)=>n+g.n,0)}]
 const items=g.map((v,i)=>{
  let part=total?v.n/total*100:0, start=acc;acc+=part
  let color=['#fa4938','#ffac47','#8973f4','#35bca8','#6699f7'][i]
  let attr=' data-filter="'+(v.name==='其余分类'?'rest':'cat')+'" data-val="'+v.name+'"'
  return ['<circle cx="60" cy="60" r="48" pathLength="100" stroke="'+color+'" stroke-width="17" stroke-dasharray="'+Math.max(0,part-(count===1?0:Math.min(part*.2,.65)))+' 100" stroke-dashoffset="'+(-start)+'" '+attr+'><title>'+v.name+' '+cash(v.n)+'</title></circle>','<button class="legend"'+attr+'><i style="background:'+color+'"></i>'+v.name+'<b>'+(masked?'••':part.toFixed(1)+'%')+'</b></button>']
 })
 return '<article class="card"><div class="row"><h2>消费构成</h2><button class="link" onclick="go(2)">分类详情'+icon('ChevronRight',15)+'</button></div><div class="ringbox"><div class="ring"><svg viewBox="0 0 120 120" fill="none"><circle cx="60" cy="60" r="48" stroke="#f4f5f7" stroke-width="17"/>'+items.map(i=>i[0]).join('')+'</svg><div><b>'+count+'</b><small>消费分类</small></div></div><div class="keys">'+(items.map(i=>i[1]).join('')||blank)+'</div></div></article>'
}
function ranks(a,key,limit=Infinity){
 let g=group(a,o=>o[key]||'未记录')
 return '<div class="ranking">'+(g.slice(0,limit).map((v,i)=>drill(key,v.name,'<span class="avatar" style="background:'+(['#ffede9','#fff4df','#f0edff'][i]||'#f4f5f8')+';color:'+(['#f44131','#ed9323','#8864ea'][i]||'#8a91a0')+'">'+String(i+1).padStart(2,'0')+'</span><div><div class="row"><span class="clip">'+esc(v.name)+'</span><b>'+cash(v.n)+'</b></div><div class="track"><div style="width:'+(masked?0:100*v.n/(g[0].n||1))+'%"></div></div></div>','bar')).join('')||blank)+'</div>'
}
function plot(){
 const el=$('.chart');if(!el)return
 const a=live(),digits=period==='year'?4:period==='month'?7:10
 const keys=unique(listed().map(o=>o.date.slice(0,digits))).reverse()
 const values=keys.map(k=>sum(a.filter(o=>o.date.startsWith(k)))/100)
 if(masked){el.innerHTML='<div class="empty">金额已隐藏</div>';return}
 const w=el.clientWidth,h=el.clientHeight||215,peak=Math.max(...values,1),step=10**Math.floor(Math.log10(peak/4)),tick=Math.ceil(peak/4/step)*step
 const left=48,right=w-26,bottom=h-30,top=34
 let markup='<defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#ff5a41" stop-opacity=".24"/><stop offset="1" stop-color="#ff5a41" stop-opacity=".01"/></linearGradient></defs>'
 for(let i=0;i<=4;i++){
  const y=bottom-(bottom-top)*i/4
  markup+='<path d="M'+left+' '+y+'H'+right+'" stroke="#e9ebef" stroke-dasharray="4 5"/><text text-anchor="end" x="'+(left-10)+'" y="'+(y+4)+'">'+Number((i*tick).toFixed(2)).toLocaleString()+'</text>'
 }
 const points=values.map((v,i)=>[keys.length===1?(left+right)/2:left+(right-left)*i/(keys.length-1),bottom-(bottom-top)*v/(tick*4)])
 let line='M'+points[0].join(' ')
 points.slice(1).forEach(([x,y],i)=>{let [px,py]=points[i],mid=(px+x)/2;line+=' C'+mid+' '+py+' '+mid+' '+y+' '+x+' '+y})
 markup+='<path fill="url(#shade)" d="'+line+'V'+bottom+'H'+points[0][0]+'Z"/><path fill="none" stroke="#fa4936" stroke-width="3" d="'+line+'"/>'
 let stride=Math.ceil(keys.length*57/(right-left)),max=values.indexOf(Math.max(...values))
 points.forEach(([x,y],i)=>{
  let k=keys[i],label=digits===4?k:digits===10?k.slice(5).replace('-','/'):year?Number(k.slice(5))+'月':k.slice(2).replace('-','.')
  markup+='<g data-filter="date" data-val="'+k+'" data-i="'+i+'"><circle cx="'+x+'" cy="'+y+'" r="4" fill="white" stroke="#fb4935" stroke-width="2.5"/><rect x="'+(x-Math.min(24,(right-left)/keys.length/2))+'" y="0" width="'+Math.min(48,(right-left)/keys.length)+'" height="'+h+'" fill="transparent"/>'+((i%stride===0&&keys.length-i>stride||i===keys.length-1||i===0)?'<text x="'+x+'" y="'+(bottom+23)+'" text-anchor="middle">'+label+'</text>':'')+'</g>'
 })
 let [x,y]=points[max],cx=Math.max(49,Math.min(w-45,x))
 el.innerHTML='<svg viewBox="0 0 '+w+' '+h+'">'+markup+'<g pointer-events="none"><rect x="'+(cx-43)+'" y="'+(y-35)+'" width="86" height="25" rx="8" fill="#fa4936"/><text x="'+cx+'" y="'+(y-18)+'" class="value" text-anchor="middle">'+cash(values[max]*100)+'</text></g></svg><div class="tip" hidden></div>'
 for(let g of el.querySelectorAll('[data-i]')){
  let i=+g.dataset.i,t=el.lastChild
  g.onmouseenter=()=>{t.hidden=false;t.textContent=keys[i]+' · '+cash(values[i]*100);t.style.left=Math.max(80,Math.min(w-80,points[i][0]))+'px';t.style.top=points[i][1]-7+'px'}
  g.onmouseleave=()=>t.hidden=true
 }
}
window.onresize=plot
function table(a){
 return !a.length?blank:'<div class="table"><div class="order head"><span>商品 / 店铺</span><span>下单日期</span><span>分类</span><span>订单状态</span><span style="text-align:right">实付金额</span></div>'+a.map(o=>{
  let [,ic,color]=kind(o)
  return '<button class="order" data-id="'+esc(o.id)+'"><div class="flex"><span class="avatar" style="color:'+color+';background:'+color+'16">'+icon(ic,19)+'</span><div><div class="clip">'+esc(o.items[0].title)+'</div><small class="clip">'+esc(o.shop)+' · '+qty([o])+' 件</small></div></div><span>'+o.date.slice(0,10)+'</span><span>'+o.cat+'</span><span class="pill '+(!valid(o)?'cancel':['已完成','交易成功'].includes(o.status)?'':'pending')+'">'+esc(o.status)+'</span><b>'+cash(o.cents)+'</b>'+icon('ChevronRight',15)+'</button>'
 }).join('')+'</div>'
}
function filtered(){
 let f=filters,top=group(live(),o=>o.cat).slice(0,4).map(g=>g.name)
 let a=listed().filter(o=>(!f.live||valid(o))&&(!f.rest||!top.includes(o.cat))&&(!f.date||o.date.startsWith(f.date))&&['cat','status','shop','city','pay','dateKey'].every(k=>!f[k]||(o[k]||'未记录')===f[k])&&(!f.query||o.search.includes(f.query.toLowerCase().trim())))
 if(f.sort)a.sort((a,b)=>f.sort==='金额从高到低'?b.cents-a.cents:a.cents-b.cents)
 return a
}
function details(){
 let all=listed()
 const pick=(key,label)=>select(key,unique(all.map(o=>o[key]||'未记录')),label,filters[key])
 section.innerHTML='<div class="card"><div class="row"><h2>订单列表</h2><button class="link" onclick="go(1)">清空筛选</button></div><div class="controls"><input placeholder="搜索商品、店铺、订单号" value="'+esc(filters.query)+'" oninput="filters.query=this.value;offset=0;results()">'+pick('status','全部状态')+pick('cat','全部分类')+(all.some(o=>o.city)?pick('city','全部城市'):'')+pick('dateKey','全部月份')+select('sort',['金额从高到低','金额从低到高'],'最新优先',filters.sort)+'</div><div class="controls">'+['shop','date','pay','rest','live'].filter(k=>filters[k]).map(k=>'<button class="btn" onclick="delete filters.'+k+';offset=0;details()">'+esc(k==='live'?'有效订单':filters[k])+icon('X',13)+'</button>').join('')+'</div><div id="results"></div></div>'
 results()
}
function results(){
 let a=filtered()
 if(offset>=a.length)offset=0
 $('#results').innerHTML='<div class="muted">共 '+a.length+' 笔订单　·　有效实付 '+cash(sum(a.filter(valid)))+'</div>'+table(a.slice(offset,offset+size))+(a.length>size?'<div class="flex pager"><button class="btn" onclick="turn(-1)" '+(!offset?'disabled':'')+'>'+icon('ChevronLeft')+'</button>'+ (offset/size+1)+' / '+Math.ceil(a.length/size)+'<button class="btn" onclick="turn(1)" '+(offset+size>=a.length?'disabled':'')+'>'+icon('ChevronRight')+'</button></div>':'')
}
function turn(d){offset+=size*d;results();window.scrollTo(0,0)}
function show(id){
 let o=data.orders.find(o=>o.id===id)
 if(!o)return dialog.close()
 dialog.dataset.id=id
 dialog.innerHTML='<div class="row"><h2>订单详情</h2><button onclick="dialog.close()">'+icon('X',23)+'</button></div><div class="summary space">'+cash(o.cents)+'</div><div class="muted">'+esc(o.status)+' · '+(valid(o)?'计入实付':'未计入实付')+'</div>'+[['下单时间',o.date],['订单号',o.id],['店铺',o.shop],['支付方式',o.pay],['收货城市',o.city],['消费分类',o.cat],['来源',o.source]].filter(([,v])=>v).map(([k,v])=>'<div class="row details"><span class="muted" style="flex:none">'+k+'</span><span>'+esc(v||'—')+'</span></div>').join('')+'<h3>商品清单 · '+qty([o])+' 件</h3>'+o.items.map(i=>'<div class="item">'+esc(i.title)+'<small>'+esc([i.sku,i.variant,masked?'':i.price].filter(Boolean).join(' · '))+'　× '+i.qty+'</small></div>').join('')
 if(!dialog.open)dialog.showModal()
}
dialog.onclick=e=>{if(e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
function insights(a){
 let all=listed()
 function block(title,key){return '<div class="card"><h2>'+title+'</h2>'+ranks(a,key)+'</div>'}
 section.innerHTML='<div class="grid"><div class="card span"><div class="row" style="flex-wrap:wrap">'+[['最高单笔',a.length?cash(Math.max(...a.map(o=>o.cents))):'—'],['消费店铺',unique(a.map(o=>o.shop)).length+' 家'],['下单天数',unique(a.map(o=>o.date.slice(0,10))).length+' 天'],[platform==='tb'?'交易关闭':'已取消',all.filter(o=>/关闭|取消/.test(o.status)).length+' 笔']].map(([k,v])=>'<div><div class="muted">'+k+'</div><div class="summary">'+v+'</div></div>').join('')+'</div><div>'+block('分类支出','cat') +[['收货城市','city'],['支付方式','pay']].filter(([,k])=>a.some(o=>o[k])).map(([label,k])=>'<div class="space">'+block(label,k)+'</div>').join('')+'<div class="space">'+block('活跃月份','dateKey')+'</div></div>'+block('店铺支出','shop')+'</div>'
}
function files(){
 section.innerHTML='<div class="card"><div class="row"><h2>本地账单</h2><span class="pill">已合并 '+data.duplicates+' 笔重复订单</span></div>'+[...data.sources].sort((a,b)=>b.name.localeCompare(a.name)).map(f=>'<div class="row file"><div class="flex"><span class="avatar" style="color:#13a57a;background:#e6f8f2">'+icon('FileSpreadsheet',21)+'</span><div>'+esc(f.name)+'<small>'+f.time+'</small></div></div><div>'+f.count+' 笔</div></div>').join('')+'<p class="space notice">'+storeName()+'订单表按 '+platform+'_2026.xlsx 的格式放入数据目录。新增或覆盖后，重新打开花迹即可读取。</p></div><div class="card space"><h2>统计口径</h2><p class="space notice">同一订单只计一次，跨文件重复时采用最近修改的文件。按下单日期归属年份。<br>实付含待收货订单，排除取消、关闭、待付款和已识别的全额退款。部分退款以表内实付为准。<br>分类按首件商品和店铺名称估算，整单计入一个分类。趋势只展示有订单的时段。</p></div>'
}
function download(){
 let a=page===1?filtered():page===2?live():listed()
 if(!a.length)return note('没有可导出的订单')
 let csv=[['订单号','订单时间','状态','店铺','商品','件数','分类','城市','支付方式','实付金额','计入金额'],...a.map(o=>['\t'+o.id,o.date,o.status,o.shop,o.items.map(i=>i.title+' ×'+i.qty).join(' / '),qty([o]),o.cat,o.city,o.pay,(o.cents/100).toFixed(2),valid(o)?(o.cents/100).toFixed(2):'0.00'])].map(r=>r.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 let aTag=document.createElement('a');aTag.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));aTag.download=storeName()+'订单_'+(year||'全部')+'.csv';aTag.click();setTimeout(()=>URL.revokeObjectURL(aTag.href),3000)
}
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-filter],[data-id]:not(dialog)')
 if(!b)return
 if(b.dataset.id)return show(b.dataset.id)
 let k=b.dataset.filter
 page=1;offset=0;filters={live:true,[k==='date'&&b.dataset.val.length===7?'dateKey':k]:b.dataset.val};render();window.scrollTo(0,0)
})
document.onchange=e=>{
 let k=e.target.dataset.key
 if(!k)return
 if(k==='platform')return choose(e.target.value)
 if(k==='year'){year=e.target.value;period='month';go(page)}
 else{filters[k]=e.target.value;offset=0;details()}
}
async function api(path,method='GET'){
 let r=await fetch(path,{method,headers:{'X-Ledger':'1'}})
 if(!r.ok)throw Error()
 return r.json()
}
async function folder(){try{await api('folder','POST')}catch{note('请打开应用旁的「数据」文件夹')}}
async function loadOrders(){
 try{
  books=await api('data')
  receiveTheme(await api('theme'))
  if(skin()&&look[7])randomLook()
  for(const d of [books.tb,books.jd]){
  d.orders.sort((a,b)=>b.date.localeCompare(a.date))
  for(let o of d.orders){o.cat=kind(o)[0];o.dateKey=o.date.slice(0,7);o.search=[o.id,o.shop,...o.items.flatMap(i=>[i.title,i.sku,i.variant])].join(' ').toLowerCase()}
  }
  activate(books.platform)
  if(!books.hideGuide)openGuide()
 }catch(e){console.error(e);section.textContent='读取失败，请重新打开花迹 · Billens'}
}
loadOrders()
setInterval(()=>api('ping').catch(()=>{}),120000)
