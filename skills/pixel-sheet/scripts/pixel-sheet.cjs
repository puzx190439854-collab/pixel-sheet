#!/usr/bin/env node
'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const {parseArgs} = require('node:util')
const {execFileSync} = require('node:child_process')
const {asGrid,fromGrid} = require('./grid.cjs')
const {convert} = require('./engine.cjs')
const {readPng,writePng} = require('./png.cjs')
const {readCells} = require('./cells.cjs')
const workbook = require('./workbook.cjs')

const usage = `Pixel Sheet · Node 20+
  node pixel-sheet.cjs INPUT --out DIR [options]
  node pixel-sheet.cjs --demo --out DIR
  INPUT  PNG / XLSX / JSON grid, or JPG / WebP with ImageMagick
  --width 1..256   --height 1..256   One dimension keeps aspect ratio
  --colors 2..128  --threshold 0..255  PNG defaults to 32 colors, alpha 128
  --scale 2..12    Preview multiplier, default 8
  DIR must be new or empty. No files are overwritten.
  Outputs sprite.png, sprite-Nx.png, sprite.xlsx and grid.json`

function integer(value,lo,hi,key) {
  if(!/^\d+$/.test(value)||Number(value)<lo||Number(value)>hi)throw Error(key+' must be an integer in '+lo+'..'+hi)
  return Number(value)
}
function readOther(bytes,ext) {
  const type=ext==='.webp'?'webp':'jpeg'
  const signature=type==='webp'?bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP':bytes[0]===255 && bytes[1]===216
  if(!signature)throw Error('Unexpected image type')
  try {
    const args=['-limit','width','8192','-limit','height','8192','-limit','memory','256MiB','-limit','disk','0',type+':-[0]','-auto-orient','-depth','8','png32:-']
    return readPng(execFileSync('magick',args,{input:bytes,maxBuffer:72*1024*1024,timeout:25000,windowsHide:true}))
  } catch {
    throw Error('Cannot decode JPG / WebP. Supply a PNG or use ImageMagick 7.')
  }
}
function equals(a,b,stage){
  if(a.width!==b.width||a.height!==b.height||!Buffer.from(a.data).equals(Buffer.from(b.data)))throw Error(stage+' pixel verification failed')
}
function verifyPreview(source,big,z){
  if(big.width!==source.width*z||big.height!==source.height*z)throw Error('Wrong preview size')
  for(let y=0;y<big.height;y++)for(let x=0;x<big.width;x++){
    const i=(Math.floor(y/z)*source.width+Math.floor(x/z))*4,j=(y*big.width+x)*4
    for(let c=0;c<4;c++)if(source.data[i+c]!==big.data[j+c])throw Error('Preview mismatch at '+x+','+y)
  }
}
async function main(){
  const options={demo:{type:'boolean'},help:{type:'boolean',short:'h'}}
  for(const key of ['out','width','height','colors','threshold','scale'])options[key]={type:'string'}
  const {values:v,positionals:p}=parseArgs({options,allowPositionals:true})
  if(v.help){console.log(usage);return}
  if(!v.out||p.length!==(v.demo?0:1))throw Error(usage)
  const input=v.demo?path.join(__dirname,'../assets/moon.png'):p[0]
  const dir=path.resolve(v.out), ext=path.extname(input).toLowerCase()
  if ((await fs.stat(input)).size>32*1024*1024) throw Error('Input size exceeds 32 MiB')
  const bytes=await fs.readFile(input)
  let src
  if(ext==='.xlsx')src=readCells(bytes)
  else if(ext==='.json')src=fromGrid(JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')))
  else if(ext==='.png')src=readPng(bytes)
  else if(['.jpg','.jpeg','.webp'].includes(ext))src=readOther(bytes,ext)
  else throw Error('Expected .png, .json, .xlsx, .jpg or .webp')
  const scale=integer(v.scale??'8',2,12,'scale')
  const exact=ext==='.xlsx'||ext==='.json'
  let w=v.width===undefined?0:integer(v.width,1,256,'width')
  let h=v.height===undefined?0:integer(v.height,1,256,'height')
  const factor=w?w/src.width:h?h/src.height:Math.min(1,(exact?256:152)/Math.max(src.width,src.height))
  w=w||Math.max(1,Math.round(src.width*factor))
  h=h||Math.max(1,Math.round(src.height*factor))
  if(w>256||h>256)throw Error('Scaled side exceeds 256. Choose a smaller size or supply both dimensions.')
  const threshold=integer(v.threshold??128,0,255,'threshold')
  const colors=integer(v.colors??32,2,128,'colors')
  const resized=w!==src.width||h!==src.height
  const art=exact&&!resized&&!v.colors?src:convert(src,{width:w,height:h,threshold,colors})
  const grid=asGrid(art)
  const png=writePng(art,1),preview=writePng(art,scale)
  const xlsx=Buffer.from(await workbook(art).arrayBuffer())
  equals(art,fromGrid(grid),'Grid')
  equals(art,readCells(xlsx),'Workbook')
  equals(art,readPng(png),'PNG')
  verifyPreview(art,readPng(preview),scale)
  await fs.mkdir(dir,{recursive:true})
  if ((await fs.readdir(dir)).length)throw Error('Output directory is not empty. Choose a new --out directory.')
  const files={'sprite.png':png,['sprite-'+scale+'x.png']:preview,'sprite.xlsx':xlsx,
    'grid.json':JSON.stringify(grid,null,2)+'\n'}
  for(const [name,body] of Object.entries(files))await fs.writeFile(path.join(dir,name),body,{flag:'wx'})
  console.log(JSON.stringify({width:w,height:h,colors:Object.keys(grid.palette).length,
    filled:grid.rows.join('').replaceAll('.','').length,scale,verified:true,files:Object.keys(files)},null,2))
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
