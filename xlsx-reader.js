// Local OOXML reader. Parses data and cell styles only. It never runs macros or formulas.
globalThis.readPixelSheet = (() => {
'use strict';
const dec=new TextDecoder(), cap=32_000_000;
function check(value,reason='无法读取，请选择未加密的 .xlsx 文件。'){if(!value)throw Error(reason)}
function unzip(bytes){
 const u=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),r=p=>u.getUint16(p,true),l=p=>u.getUint32(p,true);
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&l(end)!==0x06054b50)end--;
 check(end>=0&&l(end)===0x06054b50);
 let p=l(end+16),entries=new Map();
 for(let i=0;i<r(end+10);i++){
  check(l(p)===0x02014b50);
  check(entries.size<2048,'工作簿内容过多。');
  const name=dec.decode(bytes.subarray(p+46,p+46+r(p+28)));
  entries.set(name,{zip:r(p+10),size:l(p+24),clen:l(p+20),at:l(p+42)});
  p+=46+r(p+28)+r(p+30)+r(p+32)
 }
 return async path=>{
  const v=entries.get(path);if(!v)return null;
  check(l(v.at)===0x04034b50&&v.size<cap,'工作表过大。请使用独立的像素画工作簿。');
  let base=v.at+30+r(v.at+26)+r(v.at+28),data=bytes.subarray(base,base+v.clen);
  check(v.zip===8||v.zip===0);
  if(v.zip===8){
   let stream;
   try{stream=new DecompressionStream('deflate-raw')}catch{throw Error('浏览器不支持解压，请使用新版 Chrome 或 Edge。')}
   const reader=new Blob([data]).stream().pipeThrough(stream).getReader(),out=new Uint8Array(v.size);
   let pos=0;
   while(true){const x=await reader.read();if(x.done)break;check(x.value.length+pos<=v.size);out.set(x.value,pos);pos+=x.value.length}
   check(pos===v.size);data=out
  }
  const doc=new DOMParser().parseFromString(dec.decode(data),'application/xml');
  check(!doc.getElementsByTagName('parsererror').length);return doc
 }
}
const nodes=(n,s)=>n?n.getElementsByTagNameNS('*',s):[],one=(n,s)=>nodes(n,s)[0],attr=(n,s)=>n?.getAttribute(s);
function path(t){let p=t.startsWith('/')?[]:['xl'];for(let a of t.split('/')){if(a==='..')p.pop();else if(a&&a!=='.')p.push(a)}return p.join('/')}
const indices=('000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333').split(' ');
function tint(hex,t){
 if(!t)return hex;
 let rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255),min=Math.min(...rgb),max=Math.max(...rgb),l=(min+max)/2,q=t>0?l+(1-l)*t:l*(1+t),s=(max-min)/(1-Math.abs(2*l-1)||1),a=s*(1-Math.abs(2*q-1));
 return rgb.map(v=>Math.min(255,Math.max(0,Math.round(255*(q+(v-l)*a/(max-min||1))))).toString(16).padStart(2,'0')).join('')
}
async function openBook(bytes){
 let get=unzip(bytes),wb=await get('xl/workbook.xml'),rels=await get('xl/_rels/workbook.xml.rels');
 check(wb&&rels);let links=Object.create(null);let st='xl/styles.xml',theme='xl/theme/theme1.xml';
 for(const r of nodes(rels,'Relationship')){
  const loc=path(attr(r,'Target')||''),kind=attr(r,'Type')||'';
  if(kind.endsWith('/worksheet'))links[attr(r,'Id')]=loc;
  if(kind.endsWith('/styles'))st=loc;
  if(kind.endsWith('/theme'))theme=loc
 }
 const pages=Array.from(nodes(wb,'sheet'),s=>({name:attr(s,'name'),url:links[Array.from(s.attributes).find(a=>a.localName==='id')?.value]})).filter(s=>s.url);
 check(pages.length,'文件中没有可读取的工作表。');
 let [styles,t]=await Promise.all([get(st),get(theme)]);check(styles,'表格缺少颜色样式。');
 const scheme=one(t,'clrScheme');
 const colors='lt1 dk1 lt2 dk2 accent1 accent2 accent3 accent4 accent5 accent6 hlink folHlink'.split(' ').map(k=>{let c=one(scheme,k)?.firstElementChild;return attr(c,'lastClr')||attr(c,'val')});
 const idx=Array.from(nodes(one(styles,'indexedColors'),'rgbColor'),v=>attr(v,'rgb'));
 const fills=Array.from(nodes(one(styles,'fills'),'fill'),f=>{
  let p=one(f,'patternFill');if(attr(p,'patternType')!=='solid')return 0;
  const fg=one(p,'fgColor')||one(p,'bgColor');
  let hex=attr(fg,'rgb');
  if(!hex&&fg?.hasAttribute('indexed'))hex=idx[+attr(fg,'indexed')]||indices[+attr(fg,'indexed')];
  if(!hex&&fg?.hasAttribute('theme'))hex=colors[+attr(fg,'theme')];
  if(!hex||!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex))return 0;
  return parseInt(tint(hex.slice(-6),+attr(fg,'tint')),16)+1
 });
 const table=Array.from(nodes(one(styles,'cellXfs'),'xf'),xf=>fills[+attr(xf,'fillId')]||0);
 return {get,pages,table}
}

// A sheet with a dimension at A1 keeps the transparent margin around a sprite.
// Some exporters only specify the extra transparent rows and columns as layout.
function point(ref) {
 const m=/^([A-Z]{1,3})([1-9]\d*)$/.exec(ref)
 if (!m) return null
 let x=0
 for(const letter of m[1]) x=x*26+letter.charCodeAt(0)-64
 return [x,Number(m[2])]
}
return async function readPixelSheet(file) {
 const book=await openBook(new Uint8Array(await file.arrayBuffer()))
 const xml=await book.get(book.pages[0].url)
 check(xml)
 let cells=[],w=0,h=0
 for(const cell of nodes(xml,'c')){
  const xy=point(attr(cell,'r'))
  const color=book.table[+attr(cell,'s')]
  if(!xy || !color) continue
  const [x,y]=xy
  w=Math.max(x,w); h=Math.max(y,h)
  cells.push([x,y,color-1])
 }
 const ref=point((attr(one(xml,'dimension'),'ref')||'').split(':').pop())
 if (ref) {w=Math.max(w,ref[0]);h=Math.max(h,ref[1])}
 else {
  for(const c of nodes(xml,'col')){
   const end=Number(attr(c,'max'))
   if(attr(c,'width') && end<=256) w=Math.max(w,end)
  }
  for(const r of nodes(xml,'row')){
   const end=Number(attr(r,'r'))
   if(attr(r,'ht') && end<=256) h=Math.max(h,end)
  }
 }
 check(w&&h,'第一张工作表没有可用的填色区域。')
 check(w<=256&&h<=256,'第一张工作表的画布超过了 256 × 256 格。')
 const data=new Uint8ClampedArray(w*h*4)
 for(const [x,y,c] of cells){
  const i=((y-1)*w+x-1)*4
  data[i]=c>>16;data[i+1]=(c>>8)&255;data[i+2]=c&255;data[i+3]=255
 }
 return {width:w,height:h,data}
}
})()
