let theme=null,look=[0,0,0,1,1,1,22,0],revision=Date.now(),saving=Promise.resolve(),packs=[],activePack=-1
const skin=()=>theme&&look[0],asset=(type,i)=>'asset/'+type+'/'+i+'?'+revision
function receiveTheme(info){
 packs=info.packs||[];activePack=info.active
 theme=info.theme
 if(!theme)return
 look=info.options.split('/').map(Number)
 look[1]%=theme.walls.length;look[2]%=theme.stickers.length;look[6]=Math.min(50,look[6])
 revision=Date.now()
}
function saveLook(){
 const path='appearance/'+look.join('/')
 saving=saving.then(()=>api(path,'POST')).then(r=>{if(!r.saved)throw Error()}).catch(()=>note('本次外观未能保存'))
 return saving
}
function sticker(index,cls=''){
 return '<img class="decal '+cls+'" alt="" draggable="false" src="'+asset('icon',(index+look[2])%theme.stickers.length)+'">'
}
function paint(){
 const body=document.body,active=!!skin()
 body.classList.toggle('custom',active)
 body.classList.toggle('paper',!!(active&&look[3]))
 if(theme){
  const wall=theme.walls[look[1]]
  body.style.setProperty('--tone',wall.color)
  body.style.setProperty('--scene','url("'+asset('wall',look[1])+'")')
  body.style.setProperty('--strength',look[6]/100)
 }
}
function creditLine(){
 if(!skin()||!theme.credit)return ''
 const author=esc(theme.credit)
 const link=theme.source?.startsWith('https://')?'<a target="_blank" rel="noopener noreferrer" href="'+esc(theme.source)+'">'+author+' ↗</a>':author
 return '<div class="skinCredit"><b>原作 · '+link+'</b><strong>'+esc(theme.usage||'')+'</strong></div>'
}
function decorate(){
 paint()
 const aside=$('aside')
 aside.insertAdjacentHTML('beforeend','<button class="helpButton" title="使用帮助 · F1" aria-label="使用帮助" onclick="openGuide()">'+helpArt(19)+'</button>')
 aside.querySelector('.logo').insertAdjacentHTML('afterend','<button class="versionBtn" onclick="aboutApp()" title="关于花迹 · Billens与使用帮助">v'+esc(books.version)+icon('ChevronRight',12)+'</button>')
 aside.querySelector('.sync').insertAdjacentHTML('beforebegin','<button class="nav wardrobe" title="皮肤" onclick="wardrobe()">'+icon('Palette',20)+'<span>换皮肤</span></button>')
 if(!skin())return
 aside.querySelector('.sync').insertAdjacentHTML('beforebegin',creditLine())
 if(look[4]){
  aside.querySelectorAll('button.nav').forEach((b,i)=>b.querySelector('svg').outerHTML=sticker(i))
 }
 if(theme.logos?.[platform]){
  $('.mark').classList.add('platform-logo')
  $('.mark').innerHTML='<img alt="" draggable="false" src="'+asset('logo',platform)+'">'
 }else if(look[4])$('.mark').innerHTML=sticker(5)
}
function heroDecor(){
 if(!skin())return
 const hero=$('.hero')
 if(look[5]){
  hero.querySelector('.art').remove()
  hero.classList.add('scene')
  hero.insertAdjacentHTML('beforeend','<button class="nextScene" onclick="cycle()" title="下一张壁纸" aria-label="下一张壁纸">'+icon('Image',15)+'</button>')
 }
 if(look[4]){
  hero.insertAdjacentHTML('beforeend','<button class="buddy" title="切换表情" aria-label="切换表情" onclick="cycleSticker()">'+sticker(0)+'</button>')
 }
}
function cycle(){look[1]=(look[1]+1)%theme.walls.length;paint();saveLook()}
function cycleSticker(){look[2]=(look[2]+1)%theme.stickers.length;render();saveLook()}
function randomLook(){
 const other=(i,n)=>(i+1+Math.floor(Math.random()*Math.max(1,n-1)))%n
 look[1]=other(look[1],theme.walls.length);look[2]=other(look[2],theme.stickers.length);look[0]=1
}
function modify(i,v){
 if(i===-1)randomLook()
 else {if(i===1||i===2)look[0]=1;look[i]=v}
 render();saveLook();wardrobe(true)
}
async function selectSkin(i){
 await saving
 if(i<0){modify(0,0);return}
 try{
  const info=await api('pack/'+i,'POST')
  if(!info.theme)throw Error()
  receiveTheme(info);render()
  if(dialog.open)wardrobe(true)
 }catch{if($('#packMsg'))$('#packMsg').textContent='无法启用，请检查主题包'}
}
function wardrobe(keep=false){
 if(!keep)api('packs').then(info=>{
  if(dialog.open&&dialog.classList.contains('closet')&&JSON.stringify(packs)!==JSON.stringify(info.packs)){
   packs=info.packs;activePack=info.active;wardrobe(true)
  }
 }).catch(()=>{})
 const scroll=keep?dialog.scrollTop:0
 dialog.ondragover=e=>{e.preventDefault();dialog.classList.add('dragPack')}
 dialog.ondragleave=e=>{if(!dialog.contains(e.relatedTarget))dialog.classList.remove('dragPack')}
 dialog.ondrop=e=>{
  e.preventDefault()
  dialog.classList.remove('dragPack')
  importTheme(e.dataTransfer.files[0])
 }
 dialog.classList.add('closet')
 dialog.onclose=()=>{dialog.classList.remove('closet','dragPack');dialog.ondrop=dialog.ondragover=dialog.ondragleave=dialog.onclose=null}
 const tab=(name,i)=>{
  const on=(skin()?activePack:-1)===i
  return '<button class="'+(on?'chosen':'')+'" aria-pressed="'+on+'" onclick="selectSkin('+i+')">'+(on?icon('Check',15):'')+esc(name)+'</button>'
 }
 const toggle=(name,i)=>'<button class="choice row" role="switch" aria-checked="'+!!look[i]+'" onclick="modify('+i+','+(1-look[i])+')">'+name+'<i></i></button>'
 dialog.innerHTML='<div class="row"><h2>换皮肤</h2><div class="flex"><button class="import" onclick="document.getElementById(\'pack\').click()">'+icon('Upload',16)+'导入皮肤</button><button aria-label="关闭" onclick="dialog.close()">'+icon('X',22)+'</button></div></div>'+
 '<p class="skinPickHint">'+(packs.length?'点下面的名字就能换，不用选文件。':'可从右上角添加自己的皮肤。')+'</p><div class="seg skinTabs space">'+tab('默认外观',-1)+packs.map(tab).join('')+'</div><input type="file" id="pack" accept=".zip" hidden style="display:none" onchange="importTheme(this.files[0])"><p id="packMsg"></p>'+creditLine()+
 (!skin()?'<div class="skinEmpty">'+icon('Palette',32)+'<h3>默认外观</h3><p>'+(packs.length?'点选上方皮肤即可切换，或将 ZIP 拖进此处。':'将皮肤 ZIP 拖进此处，或点击右上角导入。')+'</p></div>':
 '<div class="mini"><div>'+icon('ShoppingBag',23)+'<strong>'+esc(theme.walls[look[1]].label)+'</strong></div>'+sticker(0)+'</div>'+
 '<div class="row space"><h3>壁纸</h3><button class="link" onclick="modify(-1)">'+icon('Shuffle',15)+'随机搭配</button></div><div class="swatches">'+theme.walls.map((w,i)=>'<button title="'+esc(w.label)+'" aria-label="'+esc(w.label)+'" aria-pressed="'+(i===look[1])+'" onclick="modify(1,'+i+')"><img src="'+asset('wall',i)+'" alt=""></button>').join('')+'</div>'+
 '<div class="row space"><h3>按钮表情</h3><small>点击切换一组</small></div><div class="swatches faces">'+theme.stickers.map((s,i)=>'<button aria-label="表情 '+(i+1)+'" aria-pressed="'+(i===look[2])+'" onclick="modify(2,'+i+')"><img src="'+asset('icon',i)+'" alt=""></button>').join('')+'</div>'+
 '<div class="opts">'+toggle('插画封面',5)+toggle('表情按钮',4)+toggle('页面壁纸',3)+(look[3]?'<label class="row choice">壁纸浓度<input type="range" min="0" max="50" value="'+look[6]+'" oninput="look[6]=+this.value;paint()" onchange="saveLook()"></label>':'')+toggle('每次打开随机搭配',7)+'</div>')
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=scroll
}
async function importTheme(file){
 if(!file)return
 const msg=$('#packMsg')
 if(!/\.zip$/i.test(file.name)){msg.textContent="请选择 ZIP 格式的皮肤包";return}
 if(file.size>32*1024*1024){msg.textContent='请选择 32 MB 以内的主题包';return}
 msg.textContent='正在导入…'
 try{
  const body=await new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(file)})
  await saving
  const res=await fetch('import',{method:'POST',headers:{'X-Ledger':'1'},body})
  const info=await res.json()
  if(!info.theme)throw Error()
  receiveTheme(info);render()
  if(dialog.open&&dialog.classList.contains('closet'))wardrobe()
  else note('皮肤已导入')
 }catch{msg.textContent='导入失败，请选择花迹皮肤 ZIP 包';$('#pack').value=''}
}

function aboutApp(){
 const project={author:'Doraemon101-kk',home:'https://github.com/Doraemon101-kk/Billens_demo',support:'https://github.com/Doraemon101-kk/Billens_demo/issues'}
 const links=[[project.home,'项目主页'],[project.support,'反馈与支持']].filter(([url])=>url)
 dialog.innerHTML='<div class="row"><h2>关于花迹</h2><button aria-label="关闭" onclick="dialog.close()">'+icon('X',22)+'</button></div>'+
 '<div class="item flex"><div class="appBadge">'+icon('ShoppingBag',26)+'</div><div><h2>花迹 · Billens</h2><div class="muted">Windows　v'+esc(books.version)+'</div></div></div>'+
 '<h3>账单来源</h3>'+[['京东','jd_2026.xlsx','订单时间、数量与实付金额'],['淘宝','tb_2026.xlsx','订单提交时间、商品数量与实付金额']].map(([title,file,fields])=>'<div class="details"><div class="row"><b>'+title+'</b><code>'+file+'</code></div><div class="subtitle">'+fields+'</div></div>').join('')+
 '<p class="notice space">将订单表按实际年份命名，放进「数据」目录，重新打开花迹即可读取。所有订单均在本机分析。</p>'+
 '<h3>项目与支持</h3>'+(project.author?'<div class="details row"><span>作者</span>'+esc(project.author)+'</div>':'')+
 links.map(([url,title])=>'<a class="row details" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+title+icon('ArrowUpRight',16)+'</a>').join('')+
 '<div class="details row">界面图标<a href="https://lucide.dev/" target="_blank" rel="noopener noreferrer">Lucide ↗</a></div><p class="notice space">使用说明见 README.md。</p>'
 dialog.showModal()
}

function helpArt(size){
 const n=theme?.helpIcon
 return skin()&&Number.isInteger(n)&&theme.stickers[n]
  ? '<img alt="" draggable="false" src="'+asset('icon',n)+'">'
  : icon('BookOpen',size)
}
function openGuide(){
 let panel=$('#guide')
 if(!panel){
  panel=document.createElement('dialog')
  panel.id='guide'
  panel.setAttribute('aria-labelledby','guideTitle')
  document.body.append(panel)
 }
 if(panel.open)return
 const tips=[
  ['FolderOpen','放入年度账单','在「账单管理」打开数据目录。京东表命名为 <b>jd_2026.xlsx</b>，淘宝表命名为 <b>tb_2026.xlsx</b>，年份按实际修改。新增或覆盖后重新打开花迹。'],
  ['ChartNoAxesCombined','从图表找到订单','右上角切换平台和年份。点月份、分类或店铺查看明细，筛选后可导出 CSV。'],
  ['Palette','换个喜欢的样子','在「皮肤」点选皮肤，分别调整壁纸和表情按钮。选「原皮」即可恢复默认。']
 ]
 panel.innerHTML='<div class="guideHead"><div><small>花迹 · BILLENS</small><h2 id="guideTitle">三步看懂购物账单</h2></div><div class="guideArt">'+helpArt(38)+'</div><button aria-label="关闭帮助" onclick="this.closest(\'dialog\').close()">'+icon('X',18)+'</button></div>'+
 '<div class="guideBody">'+tips.map(([ic,title,content])=>'<div class="guideTip"><i>'+icon(ic,18)+'</i><div><h3>'+title+'</h3><p>'+content+'</p></div></div>').join('')+
 creditLine()+'<div class="guideHint" role="status">需要时，点'+(innerWidth<=700?'底栏右侧':'侧栏底部')+'的帮助按钮，或按 F1。</div>'+
 '<div class="row"><label><input type="checkbox" id="quiet" '+(books.hideGuide?'checked':'')+'>以后不再提醒</label><button autofocus class="btn dark" onclick="this.closest(\'dialog\').close()">知道了</button></div></div>'
 const box=$('#quiet')
 box.onchange=async()=>{
  box.disabled=true
  try{
   const res=await api('guide/'+(box.checked?'hide':'show'),'POST')
   if(!res.saved)throw Error()
   books.hideGuide=box.checked
  }catch{
   box.checked=books.hideGuide
   panel.querySelector('.guideHint').textContent='未能保存，请检查应用目录是否可写。'
  }finally{box.disabled=false}
 }
 panel.showModal()
}
document.addEventListener('keydown',e=>{
 if(e.key==='F1'&&books){e.preventDefault();openGuide()}
})
function decorateLens(){
 if(!skin()||!look[4])return
 section.querySelectorAll('.lensTabs button').forEach((button,i)=>button.insertAdjacentHTML('afterbegin',sticker(7+i)))
 const title=section.querySelector('.lensIntro h2')
 if(title)title.insertAdjacentHTML('afterbegin','<button class="buddy" title="切换表情" aria-label="切换表情" onclick="cycleSticker()">'+sticker(12+lens)+'</button>')
}
function companion(host,key,rows){
 const lines=theme?.reactions?.[key]
 if(!host||!skin()||!look[4]||!Array.isArray(lines)||!lines.length)return
 let i=0
 const b=document.createElement('button')
 b.className='companion';b.title='点我换一句'
 function speak(){
  const [num,line]=String(lines[i++%lines.length]).split('|')
  if(!line||!Number.isInteger(+num)||num<0||num>=theme.stickers.length)return
  const msg=line.replaceAll('{n}',rows.length).replaceAll('{q}',qty(rows)).replaceAll('{day}',rows[0]?.date.slice(0,10)||'')
  b.innerHTML='<img alt="" src="'+asset('icon',+num)+'"><span>'+esc(msg)+'</span>'
 }
 b.onclick=speak;speak()
 host.querySelector('.companion')?.remove()
 host.append(b)
}
function reactLens(label,rows){
 if(!skin()||!look[4]||!theme.reactions)return
 const h=+label.slice(0,2)
 const key=lens===1?(h>=21||h<3?'night':h<9?'morning':'clock'):lens===3?'peak':lens===4?'spiral':['06-18','11-11','12-12'].includes(label.slice(5))?'sale':rows.length>1?'busy':'day'
 const jump=$('#lensJump')
 let host=$('.lensTalk')
 if(!host){host=document.createElement('div');host.className='lensTalk';jump.before(host)}
 companion(host,key,rows)
}
