'use strict'
// Each character in a row is a native pixel. A dot is always transparent.
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
function token(n) {
  return chars[n] || String.fromCodePoint(0x4e00 + n - chars.length)
}
function asGrid({width,height,data}) {
  const palette={}, rows=[], index=new Map()
  for (let y=0;y<height;y++) {
    let row=''
    for (let x=0;x<width;x++) {
      const i=(y*width+x)*4
      if (!data[i+3]) { row+='.'; continue }
      const hex='#'+[0,1,2].map(k=>data[i+k].toString(16).padStart(2,'0')).join('').toUpperCase()
      if (!index.has(hex)) {
        if (index.size===2048) throw Error('More than 2048 colors. Retry with --colors 128.')
        const key=token(index.size)
        index.set(hex,key)
        palette[key]=hex
      }
      row+=index.get(hex)
    }
    rows.push(row)
  }
  return {width,height,palette,rows}
}
function fromGrid({palette,rows,width,height}) {
  if (!Array.isArray(rows)||!rows.length||!rows.every(row=>typeof row==='string')) throw Error('Expected rows of text')
  if (!palette||typeof palette!=='object'||Array.isArray(palette)) throw Error('Expected a palette object')
  const entries=new Map([['.',[0,0,0,0]]])
  for (const [s,hex] of Object.entries(palette)) {
    if ([...s].length!==1||s==='.'||typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex)) throw Error('Invalid palette entry '+s)
    entries.set(s,[...Buffer.from(hex.slice(1),'hex'),255])
  }
  width??=[...rows[0]].length
  height??=rows.length
  if (!Number.isInteger(width)||width<1||width>256||height!==rows.length||height>256) throw Error('Invalid grid dimensions (1–256 per side)')
  const data=new Uint8ClampedArray(width*height*4)
  rows.forEach((row,y)=>{
    const keys=[...row]
    if (keys.length!==width) throw Error('Wrong length on row '+(y+1)+', expected '+width)
    keys.forEach((s,x)=>{
      if(!entries.has(s)) throw Error('Unknown symbol '+JSON.stringify(s)+' at row '+(y+1)+', column '+(x+1))
      data.set(entries.get(s),4*(y*width+x))
    })
  })
  return {width,height,data}
}
module.exports={asGrid,fromGrid}
