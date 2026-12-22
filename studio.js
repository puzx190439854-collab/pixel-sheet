'use strict'
const $ = id => document.getElementById(id)
const art = $('art'), ctx = art.getContext('2d')
const clone = g => ({width:g.width,height:g.height,data:g.data.slice()})
const note = (message,bad=false) => {
  $('status').textContent=message
  $('status').classList.toggle('warn',bad)
}
let original, current, tool='brush', last=null, loading=0
const historyStack=[]
const basename=()=>$('name').textContent.replace(/[\\/:*?"<>|]/g,'-').slice(0,64)||'pixels'
const fail = e => note(e.message || '文件读取失败',true)
const hex = (d,i) => '#'+[0,1,2].map(j=>d[i+j].toString(16).padStart(2,'0')).join('')
function dimensions(g){
  return g.width+' × '+g.height
}
function fit(){
  if(!current)return
  const {width,height}=current
  const z=Math.min(($('stage').clientWidth-16)/width,($('stage').clientHeight-16)/height)
  const cell=z>=1?Math.floor(z):Math.max(.1,z)
  const field=$('field')
  field.style.width=width*cell+'px'
  field.style.height=height*cell+'px'
  field.style.setProperty('--cell',cell+'px')
  field.classList.toggle('grid',$('grid').checked && cell>=4)
}
new ResizeObserver(fit).observe($('stage'))
$('grid').onchange=fit
function output(){
  const z=Number($('zoom').value)
  $('result').textContent=(current.width*z)+' × '+(current.height*z)+' px · 透明 PNG'
}
$('zoom').onchange=output
function choose(id){
  tool=id
  for(const name of ['brush','pipette','rubber']){
    $(name).classList.toggle('on',tool===name)
    $(name).setAttribute('aria-pressed',String(tool===name))
  }
}
for(const id of ['brush','pipette','rubber']) $(id).onclick=()=>choose(id)
function select(color){
  $('ink').value=color
  for(const b of $('swatches').children) b.classList.toggle('active',b.title===color)
  choose('brush')
}
$('ink').oninput=()=>select($('ink').value)
function palette(){
  const used=new Map(),d=current.data
  for(let i=0;i<d.length;i+=4)if(d[i+3]){
    const color=hex(d,i)
    used.set(color,(used.get(color)||0)+1)
  }
  $('count').textContent=used.size+' 色'
  $('swatches').replaceChildren()
  for(const [color,n] of [...used].sort((a,b)=>b[1]-a[1]).slice(0,256)){
    const b=document.createElement('button')
    b.style.background=color
    b.title=color
    b.setAttribute('aria-label',color+' · '+n+' 格')
    b.classList.toggle('active',color===$('ink').value)
    b.onclick=()=>select(color)
    $('swatches').append(b)
  }
}
function show(g){
  current=g
  art.width=g.width
  art.height=g.height
  ctx.putImageData(new ImageData(g.data,g.width,g.height),0,0)
  $('width').value=g.width
  $('height').value=g.height
  $('info').textContent=dimensions(g)+' px'
  $('undo').disabled=historyStack.length===0
  palette()
  fit()
  output()
}
function saveState(){
  if(historyStack.length===30)historyStack.shift()
  historyStack.push(clone(current))
  $('undo').disabled=false
}
function validate(){
  for(const id of ['width','height','colors']){
    const field=$(id)
    if(!field.value||!field.checkValidity())throw Error('宽高应为 1–256 的整数，色数上限为 2–128。')
  }
  return {width:+$('width').value,height:+$('height').value,colors:+$('colors').value,threshold:+$('alpha').value}
}
function load(g,name,isPhoto=false){
  original=g
  historyStack.length=0
  $('name').textContent=name
  if(isPhoto){
    const z=Math.min(1,152/Math.max(g.width,g.height))
    const size=v=>Math.max(1,Math.round(v*z))
    const converted=PixelEngine.convert(g,{width:size(g.width),height:size(g.height),
      colors:Number($('colors').value)||32,threshold:+$('alpha').value})
    show(converted)
  }else show(clone(g))
  select($('swatches').firstChild?.title||'#354878')
  note('已载入 '+dimensions(g)+'。选颜色后点按或拖动画笔，右键取色。')
}
$('alpha').oninput=()=>$('limit').textContent=$('alpha').value
$('sample').onclick=()=>{loading++;load(PixelExample,'月下鲸')}
$('undo').onclick=()=>{if(historyStack.length){show(historyStack.pop());note('已撤销上一步。')}}
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&e.target.tagName!=='INPUT'){
    e.preventDefault();$('undo').click()
  }
})
$('convert').onclick=()=>{
  try{
    const next=PixelEngine.convert(original,validate())
    saveState();show(next)
    note('已从原图重新生成，撤销可恢复此前的修改。')
  }catch(e){fail(e)}
}
$('blank').onclick=()=>{
  try{
    const {width,height}=validate()
    saveState();show({width,height,data:new Uint8ClampedArray(width*height*4)})
    choose('brush');note('空白画布已就绪，可用调色板右侧的色块选色。')
  }catch(e){fail(e)}
}
function pos(e){
  const box=art.getBoundingClientRect()
  return [Math.max(0,Math.min(art.width-1,Math.floor((e.clientX-box.left)*art.width/box.width))),
    Math.max(0,Math.min(art.height-1,Math.floor((e.clientY-box.top)*art.height/box.height)))]
}
function stroke(e){
  if(!last)return
  const [x,y]=pos(e),[u,v]=last
  const steps=Math.max(Math.abs(x-u),Math.abs(y-v),1)
  const rgb=parseInt($('ink').value.slice(1),16)
  for(let s=0;s<=steps;s++){
    const ax=Math.round(u+(x-u)*s/steps),ay=Math.round(v+(y-v)*s/steps)
    const i=(ay*art.width+ax)*4
    current.data.set(tool==='rubber'?[0,0,0,0]:[rgb>>16,(rgb>>8)&255,rgb&255,255],i)
  }
  ctx.putImageData(new ImageData(current.data,art.width,art.height),0,0)
  last=[x,y]
}
art.oncontextmenu=e=>e.preventDefault()
art.onpointerdown=e=>{
  if(!e.isPrimary)return
  const [x,y]=pos(e)
  if(e.button===2||tool==='pipette'){
    const i=(y*art.width+x)*4
    if(current.data[i+3])select(hex(current.data,i))
    else choose('rubber')
    return
  }
  art.setPointerCapture(e.pointerId)
  saveState();last=[x,y];stroke(e)
}
art.onpointermove=e=>{if(e.isPrimary)stroke(e)}
art.onlostpointercapture=()=>{last=null;palette()}
function download(blob,suffix){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=basename()+suffix
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('book').onclick=()=>{
  try{download(pixelSheetBlob(current),'.xlsx')}catch(e){fail(e)}
}
$('png').onclick=()=>{
  const out=document.createElement('canvas'),z=+$('zoom').value
  out.width=current.width*z
  out.height=current.height*z
  const c=out.getContext('2d')
  c.imageSmoothingEnabled=false
  c.drawImage(art,0,0,out.width,out.height)
  out.toBlob(b=>{if(b)download(b,'-'+z+'x.png');else note('请降低倍率后重试。',true)},'image/png')
}
async function openFile(file){
  if(!file)return
  const id=++loading,name=file.name.replace(/\.[^.]+$/,'')
  note('正在本地读取…')
  try{
    if(file.size>20*1024*1024)throw Error('文件请控制在 20 MB 以内。')
    if(/\.xlsx$/i.test(file.name)){
      const g=await readPixelSheet(file)
      if(id===loading)load(g,name)
      return
    }
    if(!/\.(png|jpe?g|webp)$/i.test(file.name))throw Error('请选择 PNG、JPG、WebP 或 XLSX 文件。')
    const bitmap=await createImageBitmap(file)
    try{
      if(id!==loading)return
      const {width,height}=bitmap
      if(width*height>16_777_216||Math.max(width,height)>8192)throw Error('请缩小图片后重试，最多 1600 万像素。')
      const surface=document.createElement('canvas')
      surface.width=width
      surface.height=height
      const c=surface.getContext('2d')
      c.drawImage(bitmap,0,0)
      const g=c.getImageData(0,0,width,height)
      if(!$('colors').checkValidity()||!$('colors').value)$('colors').value=32
      load(g,name,true)
    }finally{bitmap.close()}
  }catch(e){if(id===loading)fail(e)}
}
$('open').onclick=()=>$('upload').click()
$('upload').onchange=e=>{openFile(e.target.files[0]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();openFile(e.dataTransfer.files[0])}
$('sample').click()
