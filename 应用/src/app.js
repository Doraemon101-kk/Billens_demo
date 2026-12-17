const $=q=>document.querySelector(q), section=$('section'), dialog=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(n,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>'
let books,platform='tb'
const storeName=()=>platform==='tb'?'淘宝':'京东'
function platformPicker(){
 return '<label class="picker"><select aria-label="切换平台" data-key="platform">'+['tb','jd'].map(k=>'<option value="'+k+'" '+(platform===k?'selected':'')+'>'+(k==='tb'?'淘宝':'京东')+'</option>').join('')+'</select>'+icon('ChevronDown',14)+'</label>'
}
function activate(k){
 const resume=page===6||page===5||page===2,prior=year
 platform=k;data=books[k]
 document.title='花迹 · Billens — '+storeName()
 document.body.classList.toggle('tb',k==='tb')
 year=resume?prior:'';period='month';go(resume?page:0)
}
async function choose(k){
 activate(k)
 try{if((await api('select/'+k,'POST')).saved)return}catch{}
 note('平台已切换，未能保存偏好')
}
const pages=['消费总览','订单明细','消费洞察','账单管理','购物足迹','个人报告','花迹树','我的收藏馆'],navIcons=['LayoutDashboard','ReceiptText','ChartNoAxesCombined','FolderOpen','ShoppingBag','BookOpen','House','Museum']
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
 $('aside').innerHTML='<div class="logo"><div class="mark">'+icon('ShoppingBag',25)+'</div><div>花迹<small>BILLENS</small></div></div><div class="group">我的账本</div>'+[0,1,2,5,4,7,...(treeMod.active?[6]:[]),3].map(i=>(i===3?'<div class="group">数据</div>':'')+'<button class="nav '+(page===i?'active':'')+'" title="'+pages[i]+'" onclick="go('+i+')">'+icon(navIcons[i],20)+'<span>'+pages[i]+'</span></button>').join('')+'<button class="sync" onclick="go(3)"><i class="dot" '+(bad.length?'style="background:orange"':'')+'></i><div>'+(bad.length?'部分文件异常':'本地账单')+'<small>'+data.sources.length+' 份账单 · '+data.orders.length+' 笔订单</small></div></button>'
 $('aside').classList.toggle('hasMod',!!treeMod.active)
 decorate()
 $('header').innerHTML='<div><h1>'+pages[page]+'</h1><div class="subtitle">'+(page===7?'我的展墙 · 京东与淘宝共用':page===3?'账单分析 / 数据':all.length?all.at(-1).date.slice(0,10).replaceAll('-','.')+' &nbsp;—&nbsp; '+all[0].date.slice(0,10).replaceAll('-','.'): '暂无订单')+'</div></div><div class="flex">'+(page===7?galleryNav():platformPicker()+(page!==3?dateButton()+'<button class="btn dark" onclick="download()">'+icon('Download',16)+'<span>导出明细</span></button>':'<button class="btn dark" onclick="folder()">'+icon('FolderOpen')+'打开目录</button>'))+'</div>'
 $('header').insertAdjacentHTML('beforeend',creditLine())
 $('#warn').textContent=bad.map(f=>f.name+' '+f.error).join(' · ')
 if(page===7)return gallery()
 if(page===6){mountTree();return}
 if(page===3){files();section.insertAdjacentHTML('beforeend',treeSettings());section.insertAdjacentHTML('beforeend','<button class="btn space" onclick="aboutApp()">关于花迹　v'+esc(books.version)+icon('ChevronRight',14)+'</button>');return}
 if(!all.length){section.innerHTML='<div class="card empty">还没有订单，放入 '+platform+'_年份.xlsx 后重新打开应用。<button class="btn space" style="margin-inline:auto" onclick="folder()">打开数据目录</button></div>';return}
 if(page===1)return details()
 if(page===5)return story(a)
 if(page===4)return footprints(a)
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
function filtered(f=filters,source=listed()){
 let top=f.rest?group(source.filter(valid),o=>o.cat).slice(0,4).map(g=>g.name):[]
 let a=source.filter(o=>(!f.live||valid(o))&&(!f.rest||!top.includes(o.cat))&&(!f.date||o.date.startsWith(f.date))&&['cat','status','shop','city','pay','dateKey'].every(k=>!f[k]||(o[k]||'未记录')===f[k])&&(!f.query||o.search.includes(f.query.toLowerCase().trim())))
 if(f.sort)a.sort((a,b)=>f.sort==='金额从高到低'?b.cents-a.cents:a.cents-b.cents)
 return a
}
function details(){
 let all=listed()
 const pick=(key,label)=>select(key,unique(all.map(o=>o[key]||'未记录')),label,filters[key])
 section.innerHTML='<div class="card"><div class="row"><h2>订单列表</h2><button class="link" onclick="go(1)">清空筛选</button></div><div class="controls"><input placeholder="搜索商品、店铺、订单号" value="'+esc(filters.query)+'" oninput="filters.query=this.value;offset=0;results()">'+pick('status','全部状态')+pick('cat','全部分类')+(all.some(o=>o.city)?pick('city','全部城市'):'')+dateButton(true)+select('sort',['金额从高到低','金额从低到高'],'最新优先',filters.sort)+'</div><div class="controls">'+['shop','pay','rest','live'].filter(k=>filters[k]).map(k=>'<button class="btn" onclick="delete filters.'+k+';offset=0;details()">'+esc(k==='live'?'有效订单':filters[k])+icon('X',13)+'</button>').join('')+'</div><div id="results"></div></div>'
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
 const when=BillensSeason.resolve(o)
 dialog.dataset.id=id
 dialog.innerHTML='<div class="row"><h2>订单详情</h2><button onclick="dialog.close()">'+icon('X',23)+'</button></div><div class="summary space">'+cash(o.cents)+'</div><div class="muted">'+esc(o.status)+' · '+(valid(o)?'计入实付':'未计入实付')+'</div>'+[['下单时间',o.date],['订单号',o.id],['店铺',o.shop],['支付方式',o.pay],['收货城市',o.city],['下单季节',when.season?when.hemisphere+' · '+when.season:''],['消费分类',o.cat],['来源',o.source]].filter(([,v])=>v).map(([k,v])=>'<div class="row details"><span class="muted" style="flex:none">'+k+'</span><span>'+esc(v||'—')+'</span></div>').join('')+'<h3>商品清单 · '+qty([o])+' 件</h3>'+o.items.map(i=>'<div class="item">'+esc(i.title)+'<small>'+esc([i.sku,i.variant,masked?'':i.price].filter(Boolean).join(' · '))+'　× '+i.qty+'</small></div>').join('')
 if(!dialog.open)dialog.showModal()
}
dialog.onclick=e=>{if(e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
function oldInsights(a){
 let all=listed()
 function block(title,key){return '<div class="card"><h2>'+title+'</h2>'+ranks(a,key)+'</div>'}
 section.innerHTML='<div class="grid"><div class="card span"><div class="row" style="flex-wrap:wrap">'+[['最高单笔',a.length?cash(Math.max(...a.map(o=>o.cents))):'—'],['消费店铺',unique(a.map(o=>o.shop)).length+' 家'],['下单天数',unique(a.map(o=>o.date.slice(0,10))).length+' 天'],[platform==='tb'?'交易关闭':'已取消',all.filter(o=>/关闭|取消/.test(o.status)).length+' 笔']].map(([k,v])=>'<div><div class="muted">'+k+'</div><div class="summary">'+v+'</div></div>').join('')+'</div><div>'+block('分类支出','cat') +[['收货城市','city'],['支付方式','pay']].filter(([,k])=>a.some(o=>o[k])).map(([label,k])=>'<div class="space">'+block(label,k)+'</div>').join('')+'<div class="space">'+block('活跃月份','dateKey')+'</div></div>'+block('店铺支出','shop')+'</div>'
}
function files(){
 section.innerHTML='<div class="card"><div class="row"><h2>本地账单</h2><span class="pill">已合并 '+data.duplicates+' 笔重复订单</span></div>'+[...data.sources].sort((a,b)=>b.name.localeCompare(a.name)).map(f=>'<div class="row file"><div class="flex"><span class="avatar" style="color:#13a57a;background:#e6f8f2">'+icon('FileSpreadsheet',21)+'</span><div>'+esc(f.name)+'<small>'+f.time+'</small></div></div><div>'+f.count+' 笔</div></div>').join('')+'<p class="space notice">'+storeName()+'订单表按 '+platform+'_2026.xlsx 的格式放入数据目录。新增或覆盖后，重新打开花迹即可读取。</p></div><div class="card space"><h2>统计口径</h2><p class="space notice">同一订单只计一次，跨文件重复时采用最近修改的文件。按下单日期归属年份。<br>实付含待收货订单，排除取消、关闭、待付款和已识别的全额退款。部分退款以表内实付为准。<br>分类按首件商品和店铺名称估算，整单计入一个分类。趋势只展示有订单的时段。</p></div>'
}
function download(){
 let a=page===1?filtered():[2,4,5].includes(page)?live():listed()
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
  treeMod=await api('tree').catch(()=>({}))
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
let treeMod={},treeView=null,treeSaving=Promise.resolve()
function treeSettings(){
 return '<article class="card space"><div class="row"><h2>设置 · 可选模块</h2><button role="switch" aria-checked="'+!!treeMod.active+'" class="btn '+(treeMod.active?'dark':'')+'" onclick="toggleTree()">'+(treeMod.active?'关闭花迹树':'开启花迹树')+'</button></div></article>'
}
async function toggleTree(){
 try{
  treeMod=await api(treeMod.active?'tree/off':'tree/on','POST')
  if(!treeMod.installed){alert('必须先安装一棵树。请将树模块放到应用的 src/tree 目录。');render();return}
  go(treeMod.active?6:3)
 }catch{note('未能保存模块设置')}
}
async function mountTree(){
 const panel=document.createElement('iframe')
 panel.title='花迹树';panel.className='treeFrame';panel.setAttribute('sandbox','allow-scripts')
 section.replaceChildren(panel)
 try{
  const mod=await api('tree/load')
  if(!panel.isConnected)return
  if(!mod.html){treeMod={};go(3);note('请先安装一棵树');return}
  panel.dataset.first=mod.first?'1':'0'
  treeView=treeView||mod.view||'5/a'
  panel.treeArt={visitDay:mod.visitDay,encounters:mod.encounters,session:mod.session,pack:skin()?theme.name:null,art:mod.art}
  panel.srcdoc=mod.html
 }catch{if(panel.isConnected)section.textContent='树模块读取失败，请检查安装。'}
}
window.addEventListener('message',e=>{
 const frame=$('.treeFrame')
 if(!frame||e.source!==frame.contentWindow)return
 if(e.data==='tree:ready'){
  frame.treeRefs=live()
  const orders=frame.treeRefs.map(o=>[o.date.slice(0,10),o.city,masked?0:o.cents,masked?'':o.items[0]?.title])
  const history=data.orders.filter(valid).map(o=>[o.date.slice(0,7),masked?0:o.cents,o.cat])
  frame.contentWindow.postMessage({type:'tree:data',history,platform:storeName(),...frame.treeArt,orders,masked,first:frame.dataset.first==='1',percent:Number(treeView.split('/')[0]),wind:treeView.split('/')[1]},'*')
 }else if(e.data?.type==='tree:meet'&&typeof e.data.keys==='string'&&/^(cat|bear|scene)\d{1,4}(,(cat|bear|scene)\d{1,4})?$/.test(e.data.keys)){
  api('tree/meet/'+e.data.keys,'POST').then(v=>{if(!Array.isArray(v))note('相遇记录未保存')}).catch(()=>note('相遇记录未保存'))
 }else if(e.data?.type==='tree:view'&&typeof e.data.value==='string'&&/^(0|1|3|5|10)\/[01a]$/.test(e.data.value)){
  const value=treeView=e.data.value
  treeSaving=treeSaving.then(()=>api('tree/view/'+value,'POST')).then(r=>{
   if(!r.saved)throw Error()
  }).catch(()=>note('未能保存树的显示设置'))
 }else if(e.data?.type==='tree:order'&&Number.isInteger(e.data.ref)){
  const o=frame.treeRefs?.[e.data.ref]
  if(o)show(o.id)
 }else if(e.data==='tree:intro'){
  frame.classList.add('playingIntro')
  if(frame.dataset.first==='1'){frame.dataset.first='0';api('tree/seen','POST').catch(()=>note('未能保存首次播放记录'))}
  clearTimeout(frame.introTimer)
  frame.introTimer=setTimeout(()=>frame.classList.remove('playingIntro'),12000)
 }else if(e.data==='tree:done'){clearTimeout(frame.introTimer);frame.classList.remove('playingIntro')}
})
loadOrders()
setInterval(()=>api('ping').catch(()=>{}),120000)

let footMode=0,footList=[],footIndex=0,footSort=0
function footprintGroups(a,shops){
 const map=new Map()
 for(const o of a){
  const seen=new Set()
  for(const i of o.items){
   const sku=String(i.sku||'').trim()
   const key=shops?o.shop||'未标注店铺':JSON.stringify([sku&&!/^(0+|-|无)$/.test(sku)?'sku:'+sku:'title:'+i.title.trim(),i.variant||''])
   if(!map.has(key))map.set(key,{name:shops?key:i.title,variant:shops?'':i.variant,orders:[],prices:[],units:0,sku:shops?'':sku})
   const g=map.get(key)
   g.units+=i.qty
   if(seen.has(key))continue
   seen.add(key);g.orders.push(o)
   if(!shops&&o.items.length===1&&i.qty>0&&o.cents>0)g.prices.push({date:o.date.slice(0,10),value:Math.round(o.cents/i.qty),id:o.id})
  }
 }
 return [...map.values()].map(g=>{
  g.count=g.orders.length;g.amount=sum(g.orders)
  g.first=g.orders.at(-1).date.slice(0,10);g.latest=g.orders[0].date.slice(0,10)
  g.gap=g.count>1?Math.round((Date.parse(g.latest)-Date.parse(g.first))/86400000/(g.count-1)):0
  g.low=Math.min(...g.prices.map(p=>p.value));g.delta=(g.prices[0]?.value||0)-g.low
  return g
 })
}
function footprints(a){
 const items=footprintGroups(a,false),shops=footprintGroups(a,true)
 const sets=[items.filter(x=>x.count>1),items.filter(x=>x.prices.length>1),shops,items]
 const labels=['复购商品','历史买价','常去店铺','全部商品']
 const modes=[['购买次数','最近购买','购买件数'],['最近购买','距最低价','可比次数'],['光顾次数','累计实付','最近光顾'],['最近购买','购买件数','购买次数']]
 section.innerHTML='<div class="card"><div class="traceTabs">'+labels.map((l,i)=>'<button class="'+(i===footMode?'picked':'')+'" onclick="footMode='+i+';footSort=0;render()">'+l+'<b>'+sets[i].length+'</b></button>').join('')+'</div><div class="traceTools"><input id="traceQ" placeholder="搜索商品、店铺或商品编号"><select id="traceSort">'+modes[footMode].map((l,i)=>'<option value="'+i+'" '+(i===footSort?'selected':'')+'>'+l+'</option>').join('')+'</select></div><div id="traceBody"></div></div>'
 function update(){
  let q=$('#traceQ').value.trim().toLowerCase()
  const sort=[['count','latest','units'],['latest','delta','prices'],['count','amount','latest'],['latest','units','count']][footMode][footSort]
  const score=g=>sort==='latest'?Date.parse(g.latest):sort==='prices'?g.prices.length:g[sort]
  footList=sets[footMode].filter(g=>!q||[g.name,g.sku,g.variant,...g.orders.map(o=>o.shop)].join(' ').toLowerCase().includes(q)).sort((x,y)=>score(y)-score(x)||y.latest.localeCompare(x.latest))
  footIndex=0;drawFoot()
 }
 $('#traceQ').oninput=update;$('#traceSort').onchange=e=>{footSort=+e.target.value;update()};update()
}
function drawFoot(){
 const store=footMode===2,price=footMode===1
 const cards=footList.slice(footIndex,footIndex+30).map((g,i)=>{
 const left=price?'最近 '+cash(g.prices[0].value)+' · 最低 '+cash(g.low):store?g.count+' 单 · '+g.units+' 件':g.count+' 单 · '+g.units+' 件'+(g.gap?' · 平均间隔 '+g.gap+' 天':'')
 const right=price?(masked?'••••':g.delta?'高出 '+cash(g.delta):'最近价最低'):store?cash(g.amount):g.latest
 return '<button class="traceItem" onclick="footDetail('+(i+footIndex)+')"><div><b>'+esc(g.name)+'</b><small>'+esc(g.variant||'')+' '+left+'</small></div><strong>'+right+' ›</strong></button>'
 }).join('')
 $('#traceBody').innerHTML='<p class="muted">'+footList.length+' 项 · '+(price?'按单一商品订单实付除以件数，含订单费用':store?'按账单店铺名汇总，点击查看买过的商品':'按商品编号和规格归组，缺编号时按完整标题和规格')+'</p>'+(cards||'<p>暂无匹配记录，试试切换年份或查看全部商品。</p>')+'<div class="traceTools">'+(footIndex?'<button class="btn" onclick="footIndex-=30;drawFoot();scrollTo(0,0)">上一页</button>':'')+(footIndex+30<footList.length?'<button class="btn" onclick="footIndex+=30;drawFoot();scrollTo(0,0)">下一页</button>':'')+'</div>'
}
function footDetail(i){
 const g=footList[i],store=footMode===2,prices=new Map(g.prices.map(p=>[p.id,p.value]))
 delete dialog.dataset.id
 dialog.innerHTML='<div class="row"><h2>购买记录</h2><button onclick="dialog.close()">关闭</button></div><h3>'+esc(g.name)+'</h3><p>'+esc(g.variant||'')+' '+(g.sku?'编号 '+esc(g.sku):'')+'</p><p class="muted">'+g.first+' 至 '+g.latest+' · '+g.count+' 单 · '+g.units+' 件</p>'+(store?'<h3>累计 '+cash(g.amount)+' · 平均每单 '+cash(Math.round(g.amount/g.count))+'</h3>':g.prices.length?'<h3>最近单件 '+cash(g.prices[0].value)+' · 最低 '+cash(g.low)+'</h3>':'')+g.orders.map(o=>'<button class="traceItem" data-id="'+esc(o.id)+'"><div><b>'+esc(store?o.items.map(j=>j.title+' ×'+j.qty).join('、'):o.shop)+'</b><small>'+o.date.slice(0,10)+'</small></div><strong>'+(prices.has(o.id)?cash(prices.get(o.id))+'/件':store?'整单 '+cash(o.cents):'查看订单')+' ›</strong></button>').join('')
 dialog.showModal()
}
let memoryOrder='',storyCard
function story(a){
 storyCard=null
 if(!a.length){section.innerHTML='<div class="card">这段时间还没有有效订单，换个年份看看。</div>';return}
 const day=o=>o.date.slice(0,10),hour=o=>Number(o.date.slice(11,13))
 const rank=(r,key)=>group(r,key).sort((u,v)=>v.rows.length-u.rows.length||v.rows[0].date.localeCompare(u.rows[0].date))
 const days=rank(a,day),busy=days[0],first=a.at(-1),big=a.reduce((x,y)=>x.cents>=y.cents?x:y)
 const cats=rank(a,o=>o.cat),fav=cats[0],items=footprintGroups(a,false),repeat=items.filter(g=>g.count>1).sort((x,y)=>y.count-x.count)
 const pct=(x,n=a.length)=>Math.round(100*x/n)+'%'
 const counts=Array(8).fill(0)
 for(const o of a)counts[Math.floor(hour(o)/3)]++
 const peak=Math.max(...counts),idx=counts.indexOf(peak),span=i=>String(i*3).padStart(2,'0')+'–'+String(i*3+3).padStart(2,'0')+' 时'
 const time=span(idx),week='日一二三四五六',weekday=rank(a,o=>week[new Date(day(o)+'T12:00:00').getDay()])[0]
 const title=year?year+' 年':day(first).slice(0,4)===day(a[0]).slice(0,4)?day(first).slice(0,4)+' 年':day(first).slice(0,4)+' — '+day(a[0]).slice(0,4)+' 年'
 let nickname='逛逛再说',reason='在 '+days.length+' 天里，你挑了 '+items.length+' 种商品。'
 const night=counts[0]+counts[7],again=repeat.reduce((n,g)=>n+g.count-1,0)
 if(a.length<5){nickname='初来乍到';reason='先记下这 '+a.length+' 笔订单，看看故事从哪里开始。'}
 else if(night/a.length>=.4){nickname='夜间营业';reason='晚上九点到凌晨三点，你下了 '+night+' 单，占全部订单的 '+pct(night)+'。'}
 else if(repeat.length&&again>=items.length*.4){nickname='还是老样子';reason='有 '+repeat.length+' 种商品，你买过不止一次。最常买的那款出现了 '+repeat[0].count+' 次。'}
 else if(fav.rows.length/a.length>=.35){nickname=({'图书学习':'书桌扩建中','餐饮食品':'零食柜常满','生活日用':'生活补给站'})[fav.name]||'偏爱有迹可循';reason=fav.name+' 占了 '+pct(fav.rows.length)+' 的订单，共 '+fav.rows.length+' 单。'}
 else if(cats.length>=5){nickname='什么都想逛逛';reason='这段时间逛了 '+cats.length+' 个分类，最常买的是'+fav.name+'。'}
 const card=(h,body,wide='')=>'<article class="card tale '+wide+'"><h2>'+h+'</h2>'+body+'</article>'
 const ticket=(o,label,detail=o.items[0].title)=>'<button class="taleOrder" data-id="'+esc(o.id)+'"><span>'+esc(label)+'<b>'+esc(detail)+'</b></span><em>'+day(o)+' ›</em></button>'
 const chart=counts.map((n,i)=>'<div><b>'+n+'</b><i style="height:'+Math.max(2,Math.round(72*n/peak))+'px;background:'+(n===peak?'var(--red)':'#d9dfed')+'"></i>'+String(i*3).padStart(2,'0')+'</div>').join('')
 const timeline=group(data.orders.filter(valid),o=>o.date.slice(0,4)).sort((x,y)=>x.name.localeCompare(y.name)).map(t=>({...t,top:rank(t.rows,o=>o.cat)[0]}))
 const changes=timeline.map((t,i)=>{
 let top=t.top,share=pct(top.rows.length,t.rows.length)
 return '<button class="taleYear" onclick="year=this.dataset.y;go(5)" data-y="'+t.name+'"><b>'+t.name+'</b><span>'+esc(top.name)+' · '+top.rows.length+' / '+t.rows.length+' 单<i><u style="width:'+share+'"></u></i></span><b>'+share+' ›</b></button>'
 }).join('')
 let shiftText=''
 for(let i=timeline.length-1;i>0;i--){
 const x=timeline[i-1],y=timeline[i]
 if(x.top.name!==y.top.name){shiftText=x.name+' 年买得最多的是'+x.top.name+'，到了 '+y.name+' 年，排第一的是'+y.top.name+'。';break}
 }
 const long=[...repeat].sort((x,y)=>(Date.parse(y.latest)-Date.parse(y.first))-(Date.parse(x.latest)-Date.parse(x.first)))[0]
 const returnText=long?Math.round((Date.parse(long.latest)-Date.parse(long.first))/86400000):0
 const memory=repeat.length?ticket(repeat[0].orders[0],'回购最多 · '+repeat[0].count+' 单',repeat[0].name)+(returnText&&long!==repeat[0]?ticket(long.orders[0],'第一次和最近一次相隔 '+returnText+' 天',long.name):'<p>第一次买在 '+long.first+'，最近一次在 '+long.latest+'。</p>'):'<p>这段时间，每种商品都只在一笔订单里出现过。</p>'
 const busyText=busy.rows.length>1?busy.name+'，一天 '+busy.rows.length+' 单':'每个购物日都只下一单'
 storyCard=[storeName()+'  /  '+title,nickname,reason,a.length+' 单',days.length+' 个购物日',fav.name+'  ·  '+fav.rows.length+' 单',time+'  ·  '+peak+' 单',repeat.length+' 种商品买过多次']
 section.innerHTML='<div class="tales"><article class="taleCover taleWide"><div>'+storeName()+'　/　'+title+'　购物手记</div><h2>'+nickname+'</h2><p>'+esc(reason)+'</p><div class="taleStats"><b>'+a.length+' 单</b><b>'+days.length+' 个购物日</b><b>'+cash(sum(a))+'</b></div><button onclick="saveStory()">预览分享图 ↗</button></article>'+
 card('几点最爱逛？','<p>'+time+' 下了 '+peak+' 单。按星期看，周'+weekday.name+' 最多，共 '+weekday.rows.length+' 单。</p><div class="taleChart">'+chart+'</div>')+
 card('再买一回',memory)+
 card('值得翻出来的几单',ticket(first,'这段时间的第一单'+(first===big?' · 最高单笔 '+cash(big.cents):''))+(first!==big?ticket(big,'最高单笔 · '+cash(big.cents)):'')+(busy.rows.length>1?'<p>'+busyText+'</p>'+busy.rows.slice(0,3).map(o=>ticket(o,o.date.slice(11,16))).join(''):'<p>'+busyText+'</p>'))+
 card('购物考古','<div id="memoryBox"></div>'+(a.length>1?'<button class="btn" onclick="anotherOrder()">再翻一单 ↻</button>':''))+
 (timeline.length>1?card('历年最常买的分类','<p>'+esc(shiftText||'每个有记录的年份，排第一的都是'+timeline[0].top.name+'。')+'</p>'+changes,'taleWide'):'')+'</div>'
 anotherOrder()
}
function anotherOrder(){
 const a=live(),pool=a.length>1?a.filter(o=>o.id!==memoryOrder):a
 const o=pool[Math.floor(Math.random()*pool.length)]||a[0]
 memoryOrder=o.id
 $('#memoryBox').innerHTML='<button class="taleMemory" data-id="'+esc(o.id)+'"><span>'+o.date.slice(0,10)+'　'+o.date.slice(11,16)+'</span><b>'+esc(o.items.map(i=>i.title).join('、'))+'</b><span>'+esc(o.shop)+'　'+cash(o.cents)+' ›</span></button>'
}
function saveStory(){
 if(!storyCard)return
 const c=document.createElement('canvas');c.width=1080;c.height=1440
 const ctx=c.getContext('2d'),accent=platform==='tb'?'#c7480a':'#c62e39'
 const text=(s,y,size,color='#23243a')=>{ctx.fillStyle=color;ctx.font='bold '+size+'px "Microsoft YaHei", sans-serif';ctx.fillText(s,84,y,912)}
 ctx.fillStyle='#fff7ec';ctx.fillRect(0,0,1080,1440);ctx.fillStyle=accent;ctx.fillRect(0,0,1080,580)
 text(storyCard[0],120,40,'white');text(storyCard[1],290,102,'white')
 Array.from(storyCard[2]).join('').match(/.{1,22}/gu).forEach((s,i)=>text(s,400+58*i,38,'white'))
 text(storyCard[3]+'   /   '+storyCard[4],720,60)
 ;['最常买','下单高峰','老朋友'].forEach((l,i)=>{text(l,830+156*i,31,accent);text(storyCard[5+i],897+156*i,46)})
 text('花迹   /   BILLENS                                     购物手记',1360,33,accent)
 const img=new Image()
 img.src=c.toDataURL()
 img.alt='购物手记分享图'
 img.style.cssText='display:block;width:100%;max-height:65vh;object-fit:contain;margin:16px auto'
 delete dialog.dataset.id
 dialog.innerHTML='<div class="row"><h2>分享预览</h2><button onclick="dialog.close()">关闭</button></div><p class="muted">已隐藏金额、商品名和订单信息。也可以右键或长按图片保存。</p>'
 const link=document.createElement('a')
 link.download='花迹-'+storeName()+'-'+(year||'历年')+'.png'
 link.className='btn';link.textContent='保存图片';link.href=img.src
 dialog.append(img,link);dialog.showModal()
}
const monthSheet=document.createElement('dialog')
monthSheet.id='monthSheet'
monthSheet.setAttribute('aria-label','购物日历')
document.body.append(monthSheet)
monthSheet.onclick=e=>{if(e.target===monthSheet){const r=monthSheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)monthSheet.close()}}
const datePad=n=>String(n).padStart(2,'0')
const selectedDay=()=>page===1?(filters.date||filters.dateKey||''):''
function dateButton(inner=false){
 const label=selectedDay()||(inner?'全部月份':year?year+' 年':'全部年份')
 return '<button class="btn dateTrigger" aria-haspopup="dialog" onclick="calendarOpen()">'+icon('CalendarDays',16)+esc(label)+icon('ChevronDown',13)+'</button>'
}
let monthCursor=''
function calendarOpen(){
 const now=new Date()
 const current=now.getFullYear()+'-'+datePad(now.getMonth()+1)
 let active=selectedDay()
 monthCursor=active.length>=7?active.slice(0,7):(active||year||'')===''?data.orders[0]?.dateKey||current:listed().find(o=>o.date.startsWith(active||year))?.dateKey||(active||year)+'-01'
 calendarDraw()
 monthSheet.showModal()
}
function calendarMove(step){
 const [y,m]=monthCursor.split('-').map(Number),next=new Date(y,m-1+step,1)
 monthCursor=next.getFullYear()+'-'+datePad(next.getMonth()+1)
 calendarDraw()
}
function calendarPick(key){
 monthSheet.close()
 if(key.length<=4){
  year=key;period='month'
  if(page!==1)return go(page)
  delete filters.date;delete filters.dateKey;offset=0;render();window.scrollTo(0,0);return
 }
 const f=page===1?{...filters}:{}
 delete f.date;delete f.dateKey
 if(year&&year!==key.slice(0,4))year=key.slice(0,4)
 f[key.length===7?'dateKey':'date']=key
 page=1;offset=0;filters=f;render();window.scrollTo(0,0)
}
function calendarDraw(){
 const [y,m]=monthCursor.split('-').map(Number)
 const first=(new Date(y,m-1,1).getDay()+6)%7,count=new Date(y,m,0).getDate()
 const f=page===1?{...filters}:{}
 delete f.date;delete f.dateKey
 const source=year?data.orders.filter(o=>o.date.startsWith(String(y))):data.orders
 const monthRows=filtered(f,source).filter(o=>o.date.startsWith(monthCursor))
 const byDay=Array.from({length:count},()=>[])
 for(const o of monthRows)byDay[+o.date.slice(8,10)-1].push(o)
 const years=data.orders.map(o=>+o.date.slice(0,4)),now=new Date()
 const start=Math.min(now.getFullYear(),y,years.at(-1)||y),end=Math.max(now.getFullYear(),y,years[0]||y)
 const today=now.getFullYear()+'-'+datePad(now.getMonth()+1)+'-'+datePad(now.getDate())
 const grid=byDay.map((orders,i)=>{
 const key=monthCursor+'-'+datePad(i+1),amount=sum(orders.filter(valid))
 const label=key+'，'+orders.length+' 笔订单'+(orders.length?'，有效实付 '+cash(amount):'')
 return '<button data-day="'+key+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+(selectedDay()===key)+'" class="calDay '+(key===today?'isNow ':'')+(orders.length?'hasBuy':'')+'" onclick="calendarPick(this.dataset.day)"><b>'+(i+1)+'</b>'+(orders.length?'<small>'+orders.length+' 单</small><span>'+cash(amount)+'</span>':'')+'</button>'
 }).join('')
 const ys=Array.from({length:end-start+1},(_,i)=>end-i)
 const picker=(label,values,v,step)=>'<select aria-label="'+label+'" onchange="calendarMove((+this.value-'+v+')*'+step+')">'+values.map(k=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+k+label+'</option>').join('')+'</select>'
 monthSheet.innerHTML='<div class="row"><h2>购物日历</h2><button aria-label="关闭日历" onclick="monthSheet.close()">'+icon('X',20)+'</button></div><div class="calTop"><button aria-label="上个月" onclick="calendarMove(-1)">‹</button>'+picker('年',ys,y,12)+picker('月',Array.from({length:12},(_,i)=>i+1),m,1)+'<button aria-label="下个月" onclick="calendarMove(1)">›</button></div><div class="calSum">'+monthRows.length+' 笔订单　有效实付 '+cash(sum(monthRows.filter(valid)))+'</div><div class="calGrid">'+Array.from('一二三四五六日',d=>'<strong>'+d+'</strong>').join('')+'<i></i>'.repeat(first)+grid+'</div><div class="calActions"><button onclick="calendarPick(this.value)" value="">全部年份</button><button onclick="calendarPick(this.value)" value="'+y+'">查看 '+y+' 全年</button><button class="dark btn" onclick="calendarPick(monthCursor)">查看整月</button></div>'
 const paid=monthRows.filter(valid);companion(monthSheet.querySelector(".calSum"),paid.length?"month":"empty",paid)
}
let lens=0,lensRows=[],lensPage=0,lensPick=0
const lensNames=['概览','购物生物钟','年度热力图','消费山脉','年度螺旋']
function insights(a){
 const tabs='<div class="lensTabs" role="group" aria-label="切换消费图表">'+lensNames.map((s,i)=>'<button aria-pressed="'+(i===lens)+'" onclick="lens='+i+';insights(live())">'+s+'</button>').join('')+'</div>'
 if(!lens){oldInsights(a);section.insertAdjacentHTML('afterbegin',tabs);decorateLens();return}
 if(!a.length){section.innerHTML=tabs+'<article class="card">当前范围没有有效订单</article>';decorateLens();return}
 lensRows=[];lensPage=0
 const day=o=>o.date.slice(0,10),hour=o=>+o.date.slice(11,13)
 const yr=unique(a.map(o=>+o.date.slice(0,4))).sort((x,y)=>x-y)
 const daily=new Map()
 for(const o of a){let k=day(o);if(!daily.has(k))daily.set(k,[]);daily.get(k).push(o)}
 const maxDay=Math.max(1,...Array.from(daily.values(),sum))
 const tones=['#31466a','#356b97','#399bbc','#42d6c2','#c1f682','#ffd370','#ff867e']
 const color=(v,m)=>tones[1+Math.round(5*Math.sqrt(Math.max(0,v)/m))]
 const point=(r,t,c=240)=>[c+Math.sin(t)*r,c-Math.cos(t)*r]
 const tau=2*Math.PI
 const txt=(x,y,v,size=13,fill='#b7c6de',anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="'+fill+'">'+esc(v)+'</text>'
 const circ=(x,y,r,fill,more='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" '+more+'/>'
 const svg=(w,h,s)=>'<svg viewBox="0 0 '+w+' '+h+'" aria-label="'+lensNames[lens]+'">'+s+'</svg>'
 function hit(label,rows,s){
  if(!rows.length)return s
  let i=lensRows.push({label,rows})-1
  const title=esc(label+' · '+rows.length+' 单 · '+cash(sum(rows)))
  return '<g data-hit="'+i+'" role="button" tabindex="0" aria-label="'+title+'"><title>'+title+'</title>'+s+'</g>'
 }
 const dates=y=>Array.from({length:(Date.UTC(y+1,0,1)-Date.UTC(y,0,1))/86400000},(_,i)=>new Date(Date.UTC(y,0,i+1)).toISOString().slice(0,10))
 let graph='',legend='',summary='',focus=0
 if(lens===1){
  let bins=Array.from({length:24},()=>[])
  for(let o of a)bins[hour(o)].push(o)
  let peak=Math.max(...bins.map(b=>b.length)),money=Math.max(1,...bins.map(sum)),best=bins.findIndex(b=>b.length===peak)
  let s=[84,125,165,202].map(r=>circ(240,240,r,'none','stroke="#34415d" stroke-dasharray="3 5"')).join('')
  bins.forEach((b,i)=>{
   const t=tau*i/24,r=84+118*b.length/peak,d=.108
   const path='M'+point(84,t-d)+'L'+point(r,t-d)+'A'+r+' '+r+' 0 0 1 '+point(r,t+d)+'L'+point(84,t+d)+'A84 84 0 0 0 '+point(84,t-d)+'Z'
   if(i===best)focus=lensRows.length
   const xy=point(219,t)
   s+=hit(datePad(i)+':00 – '+datePad(i)+':59',b,'<path d="'+path+'" fill="'+(b.length?color(sum(b),money):tones[0])+'"/>'+txt(xy[0],xy[1]+5,datePad(i),13,i===best?'#fff':'#b7c6de'))
  })
  graph=svg(480,480,s+txt(240,236,datePad(best)+':00',31,'#fff')+txt(240,264,'高峰 · '+peak+' 单',14,'#68ecda'))
  legend='花瓣越长，订单越多。颜色从蓝到橙表示累计实付从低到高。'
  summary='晚上 9 点至次日凌晨 3 点下了 '+a.filter(o=>hour(o)>=21||hour(o)<3).length+' 单。'
 }else if(lens===2){
  graph=yr.slice().reverse().map(y=>{
   const offset=(new Date(Date.UTC(y,0,1)).getUTCDay()+6)%7
   let s='',run=0,rest=0,best=0,gap=0,count=0
   const list=dates(y),first=day(a.at(-1)),last=day(a[0])
   for(let i=0;i<list.length;i++){
    const k=list[i],b=daily.get(k)||[],x=39+Math.floor((i+offset)/7)*16,j=(i+offset)%7
    if(k.endsWith('-01'))s+=txt(x,15,+k.slice(5,7)+'月',12,'#b7c6de','start')
    if(b.length){count++;best=Math.max(best,++run);rest=0}
    else{run=0;if(k>=first&&k<=last)gap=Math.max(gap,++rest)}
    const special=['06-18','11-11','12-12'].includes(k.slice(5))
    s+=hit(k,b,'<rect x="'+x+'" y="'+(27+j*16)+'" width="13" height="13" rx="3" fill="'+(b.length?color(sum(b),maxDay):'#26334b')+'" '+(special?'stroke="#fff"':'')+'/>')
   }
   for(let j of [0,2,4,6])s+=txt(14,38+j*16,'一二三四五六日'[j],11)
   return '<div class="lensYear"><b>'+y+'</b>　购物 '+count+' 天　最长连买 '+best+' 天　最长空档 '+gap+' 天</div><div class="lensScroll">'+svg(912,147,s)+'</div>'
  }).join('')
  legend='每格一天，按有效实付着色。白框标出 6·18、双十一和双十二。'
  summary='空档只统计首末笔订单之间、同一年内没有订单的连续天数。'
 }else if(lens===3){
  const months=yr.map(y=>Array.from({length:12},(_,m)=>a.filter(o=>o.dateKey===y+'-'+datePad(m+1))))
  const max=Math.max(1,...months.flat().map(sum))
  let s=''
  months.forEach((bins,i)=>{
   const base=128+115*i,c=['#61e5d0','#a49aff','#ff9380','#ffc666'][i%4]
   const peak=Math.max(...bins.map(sum)),best=bins.findIndex(b=>b.length&&sum(b)===peak)
   let path='M86 '+base,marks=''
   bins.forEach((b,j)=>{
    const x=86+65*j,y=base-88*sum(b)/max
    path+=' L'+x+' '+y
    if(j===best&&!i)focus=lensRows.length
    marks+=hit(yr[i]+' 年 '+(j+1)+' 月',b,circ(x,y,j===best?6:3,b.length?c:'#46546f')+circ(x,y,14,'transparent')+(j===best?txt(x,y-13,cash(peak),13,'white'):''))
   })
   s+=txt(32,base,yr[i],15,c)+'<path d="'+path+' L801 '+base+' Z" fill="'+c+'" fill-opacity=".16" stroke="'+c+'" stroke-width="2"/>'+marks
  })
  for(let j=0;j<12;j++)s+=txt(86+j*65,115*yr.length+40,j+1+'月')
  graph='<div class="lensScroll">'+svg(878,115*yr.length+60,s)+'</div>'
  legend='横向是月份，峰高按各月实付统一缩放。每年最高点标出金额。'
  summary=yr.length===1?'选「全部年份」可以叠放历年曲线。':'点山峰，查看当月最贵的一单。'
 }else{
  const first=yr[0],years=yr.at(-1)-first+1,step=172/years
  let s='',dots=[],high=Math.max(1,...a.map(o=>o.cents))
  for(let y=first;y<=yr.at(-1);y++){
   let path='',c=['#64e5cd','#a69aff','#ff9a87','#ffcf70'][(y-first)%4]
   for(let i=0;i<=366;i++){let t=i/366;path+=(i?' L':'M')+point(38+step*(y-first+t),tau*t)}
   s+='<path d="'+path+'" stroke="'+c+'" stroke-opacity=".35" fill="none"/>'
   if(!yr.includes(y))continue
   for(const k of dates(y)){
    const rows=daily.get(k);if(!rows)continue
    const t=(Date.parse('2000'+k.slice(4))-Date.UTC(2000,0,1))/86400000/366
    let nodes=''
    rows.forEach((o,j)=>{
     const u=t+(j/rows.length)/366,p=point(38+step*(y-first+u),tau*u)
     nodes+=circ(...p,2+9*Math.sqrt(Math.max(0,o.cents)/high),c,'opacity=".82" stroke="#10182d" stroke-width=".6"')
    })
    dots.push(hit(k,rows,nodes))
   }
  }
  for(let m=0;m<12;m++){let p=point(226,tau*(Date.UTC(2000,m,1)-Date.UTC(2000,0,1))/86400000/366);s+=txt(p[0],p[1]+4,m+1+'月',12)}
  graph=svg(480,480,s+dots.join('')+txt(240,245,first,14,'#fff'))
  legend='从内向外每圈一年，每笔订单一个点。金额越大，光点越大。点击查看当天订单。'
  summary=yr.map(y=>'<span style="color:'+['#64e5cd','#a69aff','#ff9a87','#ffcf70'][(y-first)%4]+'">● '+y+'</span>').join('　')
 }
 section.innerHTML=tabs+'<article class="lensBoard"><div class="lensIntro"><h2>'+lensNames[lens]+'</h2><span>'+storeName()+' · '+(year||'全部年份')+' · '+a.length+' 单</span></div><p>'+legend+'</p><div class="lensPlot '+([1,4].includes(lens)?'roundPlot':'')+'">'+graph+'</div><div class="lensNote">'+summary+'</div><button id="lensJump" aria-live="polite" onclick="document.getElementById(&quot;lensDetail&quot;).scrollIntoView({block:&quot;start&quot;})"></button></article><article class="card space" id="lensDetail"></article>'
 decorateLens()
 const plot=$('.lensPlot')
 const chooseNode=e=>{const g=e.target.closest('[data-hit]');if(g){lensPage=0;lensDetail(+g.dataset.hit)}}
 plot.onclick=chooseNode
 plot.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();chooseNode(e)}}
 lensDetail(focus)
}
function lensDetail(i){
 lensPick=i
 const {label,rows}=lensRows[i],list=lens===3?[...rows].sort((a,b)=>b.cents-a.cents):rows
 for(const g of section.querySelectorAll('[data-hit]'))g.classList.toggle('lit',+g.dataset.hit===i)
 reactLens(label,rows)
 $('#lensJump').textContent=label+' · '+rows.length+' 单 · '+cash(sum(rows))+'　查看订单 ↓'
 $('#lensDetail').innerHTML='<div class="row"><h2>'+label+'</h2><b>'+rows.length+' 单 · '+cash(sum(rows))+'</b></div>'+table(list.slice(lensPage,lensPage+10))+'<div class="row">'+(lensPage?'<button class="btn" onclick="lensPage-=10;lensDetail(lensPick)">上一页</button>':'')+(list.length>lensPage+10?'<button class="btn" onclick="lensPage+=10;lensDetail(lensPick)">下一页</button>':'')+'</div>'
}

icons.Museum='<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-4 4 3 5-6 4 4"/>'
let galleryPage=0
const frameNumber=n=>String(n).padStart(2,'0')
function galleryNav(){
 return '<div class="gNav"><button aria-label="上一面墙" onclick="galleryPage--;render()" '+(!galleryPage?'disabled':'')+'>‹</button><select aria-label="选择展墙" onchange="galleryPage=+this.value;render()">'+Array.from({length:10},(_,i)=>'<option value="'+i+'" '+(galleryPage===i?'selected':'')+'>展墙 '+frameNumber(i+1)+'</option>').join('')+'</select><button aria-label="下一面墙" onclick="galleryPage++;render()" '+(galleryPage===9?'disabled':'')+'>›</button></div>'
}
function gallery(){
 const start=galleryPage*6
 section.innerHTML='<div class="museum"><div class="gHeading"><div><small>BILLENS　 /　 PRIVATE COLLECTION</small><h2>值得留下的瞬间</h2></div><span>点击相框或拖入照片</span></div><div class="gWall"></div></div>'
 const wall=$('.gWall')
 for(let n=start+1;n<=start+6;n++){
  const slot=document.createElement('button')
  slot.className='gSlot';slot.dataset.slot=n;slot.disabled=true
  slot.innerHTML='<span class="gFrame"><span class="gMount">…</span></span>'
  wall.append(slot)
  api('gallery/'+n).then(item=>{
   if(!slot.isConnected)return
   if(item.error)throw Error()
   const title=item.title||'未命名藏品'
   slot.innerHTML='<span class="gFrame"><span class="gMount">'+(item.photo?'<img alt="">':'<span class="gPlus">＋</span><small>放入照片</small>')+'</span></span><span class="gTag"><em>'+frameNumber(n)+'</em><span>'+esc(item.photo?title:'空相框')+'</span></span>'
   if(item.photo){
    const img=slot.querySelector('img');img.src=item.photo;img.style.objectFit=item.fit?'contain':'cover'
   }
   slot.disabled=false
   slot.onclick=()=>editFrame(n,item)
   slot.ondragover=e=>{e.preventDefault();slot.classList.add('over')}
   slot.ondragleave=()=>slot.classList.remove('over')
   slot.ondrop=e=>{e.preventDefault();slot.classList.remove('over');if(e.dataTransfer.files[0])editFrame(n,item,e.dataTransfer.files[0])}
  }).catch(()=>{slot.textContent='读取失败 · 重新加载';slot.disabled=false;slot.onclick=gallery})
 }
}
async function galleryPhoto(file){
 if(!['image/png','image/jpeg','image/webp','image/avif','image/bmp'].includes(file.type))throw Error()
 const image=await createImageBitmap(file)
 try{
  const scale=Math.min(1,1600/Math.max(image.width,image.height)),canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fffaf2';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',.88)
 }finally{image.close()}
}
function editFrame(n,item,file){
 dialog.removeAttribute('data-id')
 dialog.innerHTML='<div class="row"><h2>相框 '+frameNumber(n)+'</h2><button onclick="dialog.close()" aria-label="关闭">'+icon('X',22)+'</button></div><form class="gForm"><button type="button" id="gPick"><img hidden alt="照片预览"><span>选择照片</span></button><input type="file" hidden accept="image/jpeg,image/png,image/webp,image/avif,image/bmp"><label class="gFit"><input type="checkbox"> 显示完整照片</label><label>藏品名称<input id="gTitle" maxlength="48" placeholder="给这件收藏取个名字"></label><label>我的故事<textarea id="gMemo" maxlength="160" placeholder="为什么想留下它？"></textarea></label><label>关联订单 · 可选<input id="gSearch" type="search" placeholder="搜索商品、店铺或订单号"></label><div id="gResults"></div><div id="gLink"></div><output role="status"></output><div class="row"><button type="button" class="btn" id="gClear">清空相框</button><button class="btn dark" id="gSave">保存到这里</button></div></form>'
 const form=$('.gForm'),preview=form.querySelector('img'),input=form.querySelector('[type=file]'),fit=form.querySelector('[type=checkbox]'),out=form.querySelector('output'),save=$('#gSave'),clear=$('#gClear')
 const title=$('#gTitle'),memo=$('#gMemo'),search=$('#gSearch'),results=$('#gResults'),linked=$('#gLink')
 let photo=item.photo,link=item.link||'',version=0
 title.value=item.title||'';memo.value=item.memo||'';fit.checked=!!item.fit
 clear.disabled=!item.photo
 function display(){
  preview.hidden=!photo
  if(photo)preview.src=photo
  preview.style.objectFit=fit.checked?'contain':'cover'
  form.querySelector('#gPick span').textContent=photo?'更换照片':'＋ 选择照片'
 }
 async function choose(f){
  const current=++version
  save.disabled=true;out.textContent='正在整理照片…'
  try{
   const src=await galleryPhoto(f)
   if(current!==version)return
   photo=src;display();out.textContent=''
   if(!title.value)title.value=f.name.replace(/\.[^.]+$/,'').slice(0,48)
  }catch{if(current===version)out.textContent='照片无法读取，请选择 JPG、PNG 或 WebP 图片。'}
  finally{if(current===version)save.disabled=false}
 }
 $('#gPick').onclick=()=>input.click()
 input.onchange=()=>{if(input.files[0])choose(input.files[0]);input.value=''}
 fit.onchange=display
 function showLink(){
  linked.replaceChildren()
  if(!link)return
  const k=link.slice(0,2),o=books[k]?.orders.find(o=>String(o.id)===link.slice(3))
  const b=document.createElement('button');b.type='button'
  b.textContent=(k==='jd'?'京东':'淘宝')+' · '+(o?o.date.slice(0,10)+' '+o.items[0]?.title:'暂未找到该订单')+'　×'
  b.onclick=()=>{link='';showLink()};linked.append(b)
 }
 search.oninput=()=>{
  results.replaceChildren()
  const q=search.value.trim().toLowerCase()
  if(!q)return
  for(const k of ['jd','tb']){
   for(const o of books[k].orders.filter(o=>o.search.includes(q)).slice(0,5)){
    const b=document.createElement('button');b.type='button'
    b.textContent=(k==='jd'?'京东':'淘宝')+' · '+o.date.slice(0,10)+' '+o.items[0]?.title
    b.onclick=()=>{link=k+':'+o.id;search.value='';results.replaceChildren();showLink()}
    results.append(b)
   }
  }
  if(!results.childElementCount)results.textContent='没有找到相关订单'
 }
 async function commit(remove){
  if(save.disabled)return
  if(!remove&&!photo){out.textContent='请先选择一张照片';return}
  save.disabled=clear.disabled=true
  try{
   const body=remove?'clear':await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.onerror=reject
    reader.readAsDataURL(new Blob([JSON.stringify({photo,title:title.value.trim(),memo:memo.value.trim(),link,fit:fit.checked})]))
   })
   const r=await fetch('gallery/'+n,{method:'POST',headers:{'X-Ledger':'1'},body})
   if(!(await r.json()).saved)throw Error()
   if(form.isConnected)dialog.close()
   if(page===7)gallery()
   note(remove?'相框已清空':'已保存到相框 '+frameNumber(n))
  }catch{out.textContent='保存失败，原有收藏未更改。';save.disabled=false;clear.disabled=!item.photo}
 }
 form.onsubmit=e=>{e.preventDefault();commit(false)}
 clear.onclick=()=>{if(confirm('清空这个相框的照片和记录？原始照片会保留。'))commit(true)}
 display();showLink();dialog.showModal();dialog.scrollTop=0
 if(file)choose(file)
}
