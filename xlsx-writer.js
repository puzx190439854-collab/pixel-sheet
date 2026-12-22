// Browser download adapter for the pixel editor. A single worksheet, no
// formulas or embedded images. ZIP STORE keeps the app usable from file://.
globalThis.pixelSheetBlob = (() => {
'use strict'
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const ns = 'http://schemas.openxmlformats.org/'
const sheetNS = ns + 'spreadsheetml/2006/main'
const office = ns + 'officeDocument/2006/relationships'
const types = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
const crcTable = Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0)
  return n>>>0
})
function zip(parts){
  const encode=s=>new TextEncoder().encode(s)
  const u16=x=>Uint8Array.of(x,x>>>8)
  const u32=x=>Uint8Array.of(x,x>>>8,x>>>16,x>>>24)
  const local=[],directory=[]
  let offset=0
  for(const [path,source] of Object.entries(parts)){
    const name=encode(path),bytes=encode(xml+source)
    let crc=0xffffffff
    for(const value of bytes) crc=crcTable[(crc^value)&255]^(crc>>>8)
    const meta=[u16(20),u16(0),u16(0),u16(0),u16(33),u32(~crc),
      u32(bytes.length),u32(bytes.length),u16(name.length),u16(0)]
    local.push(u32(0x04034b50),...meta,name,bytes)
    directory.push(u32(0x02014b50),u16(20),...meta,u16(0),u16(0),u16(0),u32(0),u32(offset),name)
    offset+=30+name.length+bytes.length
  }
  const count=u16(Object.keys(parts).length),size=directory.reduce((s,n)=>s+n.length,0)
  const tail=[u32(0x06054b50),u32(0),count,count,u32(size),u32(offset),u16(0)]
  return new Blob([...local,...directory,...tail],{type:types+'sheet'})
}
function column(n){
  let s=''
  for(;n>0;n=Math.floor(n/26)){n--;s=String.fromCharCode(65+n%26)+s}
  return s
}
const relationships = links => '<Relationships xmlns="'+ns+'package/2006/relationships">'+
  links.map(([k,target],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/'+k+'" Target="'+target+'"/>').join('')+'</Relationships>'
return function pixelSheetBlob({width:w,height:h,data}){
  const fills=new Map(),rows=[]
  const columns=Array.from({length:w},(_,i)=>column(i+1))
  for(let y=1;y<=h;y++){
    let row='<row r="'+y+'" ht="6.75" customHeight="1">'
    for(let x=0;x<w;x++){
      const i=((y-1)*w+x)*4
      const address=columns[x]+y
      if(data[i+3]<128){
        if((x===w-1&&y===h)||(x===0&&y===1))row+='<c r="'+address+'"/>'
        continue
      }
      const c=(data[i]*65536+data[i+1]*256+data[i+2]).toString(16).padStart(6,'0').toUpperCase()
      if(!fills.has(c)) fills.set(c,fills.size+1)
      row+='<c r="'+address+'" s="'+fills.get(c)+'"/>'
    }
    rows.push(row+'</row>')
  }
  if(fills.size>2048) throw Error('颜色超过 2048 种，请先减少颜色。')
  const palette=[...fills.keys()]
  const xf=n=>'<xf numFmtId="0" fontId="0" fillId="'+n+'" borderId="0" xfId="0" applyFill="1"/>'
  return zip({
    '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+
      '<Override PartName="/xl/workbook.xml" ContentType="'+types+'sheet.main+xml"/>'+
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+types+'worksheet+xml"/>'+
      '<Override PartName="/xl/styles.xml" ContentType="'+types+'styles+xml"/></Types>',
    '_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':'<workbook xmlns="'+sheetNS+'" xmlns:r="'+office+'"><sheets><sheet name="Pixels" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':relationships([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]),
    'xl/styles.xml':'<styleSheet xmlns="'+sheetNS+'"><fonts count="1"><font><sz val="11"/><name val="Courier New"/></font></fonts>'+
      '<fills count="'+(palette.length+2)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
      palette.map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+
      '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
      '<cellXfs count="'+(palette.length+1)+'">'+xf(0)+palette.map((_,i)=>xf(i+2)).join('')+
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+sheetNS+'"><dimension ref="A1:'+columns[w-1]+h+'"/>'+
      '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>'+
      '<sheetFormatPr defaultRowHeight="6.75"/><cols><col min="1" max="'+w+'" width="1" customWidth="1"/></cols>'+
      '<sheetData>'+rows.join('')+'</sheetData></worksheet>'
  })
}
})()
