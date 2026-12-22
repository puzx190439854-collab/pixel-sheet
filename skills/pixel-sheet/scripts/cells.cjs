'use strict';

// Read only the first worksheet's solid cell fills. No worksheet contents,
// external resources or executable parts are loaded as code.
const zlib = require('node:zlib');
const { posix } = require('node:path');
const MAX = 256, MiB = 1024 * 1024;

function check(ok, reason = 'Invalid or unsupported XLSX archive') {
  if (!ok) throw new Error(reason);
}

// ZIP32, stored or deflated. Only decompress parts selected by the workbook.
// Enforce real inflation limits even when an entry lies about its length.
function archive(input) {
  check(input instanceof Uint8Array && input.length >= 22);
  check(input.length <= 32 * MiB, 'XLSX exceeds 32 MiB');
  const b = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  const u16 = i => b.readUInt16LE(i), u32 = i => b.readUInt32LE(i);
  const first = Math.max(0, b.length - 65557);
  let end = b.length - 22;
  while (end >= first && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== b.length)) end--;
  check(end >= first && u32(end + 4) === 0);
  const count = u16(end + 10), directory = u32(end + 16);
  check(count <= 2048 && u16(end + 8) === count && directory + u32(end + 12) === end);
  const entries = new Map();
  let p = directory, budget = 32 * MiB;
  for (let i = 0; i < count; i++) {
    check(p + 46 <= end && u32(p) === 0x02014b50);
    const n = u16(p + 28), next = p + 46 + n + u16(p + 30) + u16(p + 32);
    check(n > 0 && n <= 1024 && next <= end && !u16(p + 34));
    const name = b.toString('utf8', p + 46, p + 46 + n);
    check(!entries.has(name) && !name.includes('\0'));
    entries.set(name, p);
    p = next;
  }
  check(p === end);
  return (name, optional = false) => {
    const i = entries.get(name);
    if (optional && i === undefined) return null;
    check(i !== undefined, 'XLSX is missing a required workbook part');
    const start = u32(i + 42), method = u16(i + 10);
    check(start + 30 <= directory && u32(start) === 0x04034b50);
    check(!(u16(i + 8) & 1) && !(u16(start + 6) & 1), 'Encrypted XLSX files are unsupported');
    check((method === 0 || method === 8) && method === u16(start + 8), 'Unsupported ZIP compression');
    const size = u32(i + 24), packed = u32(i + 20);
    check(size > 0 && size <= 16 * MiB && size <= budget, 'XLSX XML part is empty or too large');
    budget -= size;
    const offset = start + 30 + u16(start + 26) + u16(start + 28);
    check(offset + packed <= directory && u16(start + 26) === u16(i + 28));
    check(name === b.toString('utf8', start + 30, start + 30 + u16(start + 26)));
    let data = b.subarray(offset, offset + packed);
    if (method === 8) {
      try { data = zlib.inflateRawSync(data, { maxOutputLength: size }); }
      catch { throw new Error('Damaged or oversized deflate stream in XLSX'); }
    }
    check(data.length === size && (!zlib.crc32 || zlib.crc32(data) === u32(i + 16)), 'Damaged XLSX part');
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  };
}

// A bounded scanner for OOXML start tags. Ignore text (including formulas),
// reject DTDs and do not expand entities. Keep only the current ancestry.
function scan(xml, root, visit) {
  const stack = [], names = [];
  const token = /<!--[^]*?-->|<\?[^]*?\?>|<!\[CDATA\[[^]*?\]\]>|<(\/?)([\w.:-]+)((?:[^<>"']|"[^"<]*"|'[^'<]*')*)>/y;
  const attr = /\s+([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gy;
  const invalid = 'Invalid or unsupported XLSX XML in ' + root;
  let seen = false, i = 0;
  while ((i = xml.indexOf('<', i)) >= 0) {
    token.lastIndex = i;
    const m = token.exec(xml);
    check(m, invalid);
    i = token.lastIndex;
    if (!m[2]) continue;
    if (m[1]) {
      check(stack.pop() === m[2] && !m[3].trim(), invalid);
      names.pop();
      continue;
    }
    const name = m[2].split(':').pop();
    if (!stack.length) {
      check(!seen && name === root, invalid);
      seen = true;
    }
    check(stack.length < 64 && m[3].length <= 65536, invalid);
    const a = Object.create(null);
    attr.lastIndex = 0;
    let match, pos = 0;
    while ((match = attr.exec(m[3]))) {
      a[match[1].split(':').pop()] = match[2] ?? match[3];
      pos = attr.lastIndex;
    }
    const rest = m[3].slice(pos).trim();
    check(!rest || rest === '/', invalid);
    visit(name, a, names.at(-1), names.at(-2), names.at(-3));
    if (!rest) { stack.push(m[2]); names.push(name); }
  }
  check(seen && !stack.length, invalid);
}

const themeKeys = 'lt1 dk1 lt2 dk2 accent1 accent2 accent3 accent4 accent5 accent6 hlink folHlink'.split(' ');
const indexed = ('000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF '.repeat(2) +
  '800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF ' +
  '000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 ' +
  '3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333').split(' ');

function rgba(a, theme, custom) {
  if (!a) return null;
  const hex = a.rgb || custom[+a.indexed] || indexed[+a.indexed] || theme[+a.theme];
  if (!hex || !/^(?:[\da-f]{2})?[\da-f]{6}$/i.test(hex)) return null;
  // Excel treats ARGB solid fills as opaque even when the high byte is 00.
  let rgb = [...Buffer.from(hex.slice(-6), 'hex')];
  const t = +a.tint;
  if (t && Math.abs(t) <= 1) {
    const min = Math.min(...rgb), max = Math.max(...rgb), l = (min + max) / 2;
    const q = t > 0 ? l + (255 - l) * t : l * (1 + t);
    const scale = Math.min(q, 255 - q) / (Math.min(l, 255 - l) || 1);
    rgb = rgb.map(v => Math.round(q + (v - l) * scale));
  }
  return [...rgb, 255];
}

function styles(xml, themeXml) {
  const theme = [], custom = [], fills = [], ids = [];
  if (themeXml) scan(themeXml, 'theme', (name, a, parent, grand) => {
    const key = themeKeys.indexOf(parent);
    if (grand === 'clrScheme' && key >= 0) theme[key] = a.lastClr || a.val;
  });
  let solid = false;
  scan(xml, 'styleSheet', (name, a, parent, grand, section) => {
    if (name === 'fill' && parent === 'fills') { fills.push(null); solid = false; }
    if (name === 'patternFill' && parent === 'fill') solid = a.patternType === 'solid';
    if (solid && parent === 'patternFill' && grand === 'fill' && section === 'fills' && fills.length) {
      if (name === 'fgColor' || (name === 'bgColor' && !fills.at(-1))) fills[fills.length - 1] = a;
    }
    if (name === 'xf' && parent === 'cellXfs') ids.push(Number(a.fillId || 0));
    if (name === 'rgbColor' && parent === 'indexedColors') custom.push(a.rgb);
    check(fills.length <= 65536 && ids.length <= 65536 && custom.length <= 256, 'Too many XLSX styles');
  });
  const colors = fills.map(a => rgba(a, theme, custom));
  return ids.map(id => colors[id]);
}

function point(ref) {
  const m = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/.exec(ref);
  check(m, 'Invalid worksheet cell address');
  let x = 0;
  for (const letter of m[1]) x = x * 26 + letter.charCodeAt(0) - 64;
  return [x, +m[2]];
}

function readCells(buffer) {
  const get = archive(buffer), sheets = new Map();
  let sheet, style = 'xl/styles.xml', theme = 'xl/theme/theme1.xml';
  scan(get('xl/_rels/workbook.xml.rels'), 'Relationships', (name, a) => {
    if (name !== 'Relationship' || a.TargetMode === 'External') return;
    const kind = a.Type?.split('/').pop();
    if (!['worksheet', 'styles', 'theme'].includes(kind)) return;
    check(a.Target && a.Id && !/[:\\]/.test(a.Target), 'Invalid XLSX part reference');
    const file = posix.resolve('/xl', a.Target).slice(1);
    if (kind === 'worksheet') sheets.set(a.Id, file);
    if (kind === 'styles') style = file;
    if (kind === 'theme') theme = file;
  });
  scan(get('xl/workbook.xml'), 'workbook', (name, a, parent) => {
    if (!sheet && name === 'sheet' && parent === 'sheets') sheet = sheets.get(a.id);
  });
  check(sheet, 'No worksheet found in XLSX');
  const palette = styles(get(style), get(theme, true));
  const pixels = new Uint8ClampedArray(MAX * MAX * 4);
  let width = 0, height = 0, cols = 0, rows = 0, dimension = false;
  let col = 0, row = 0, count = 0;
  function include(x, y) {
    check(Number.isInteger(x) && Number.isInteger(y) && x > 0 && y > 0, 'Invalid worksheet coordinates');
    check(x <= MAX && y <= MAX, 'First worksheet exceeds 256 × 256 cells');
    width = Math.max(width, x);
    height = Math.max(height, y);
  }
  scan(get(sheet), 'worksheet', (name, a, parent) => {
    if (name === 'dimension' && parent === 'worksheet') {
      for (const ref of (a.ref || '').split(':')) include(...point(ref));
      dimension = true;
    }
    if (name === 'col' && parent === 'cols' && a.width) cols = Math.max(cols, +a.max);
    if (name === 'row' && parent === 'sheetData') {
      row = a.r ? +a.r : row + 1;
      col = 0;
      if (a.ht) rows = Math.max(rows, row);
    }
    if (name !== 'c' || parent !== 'row') return;
    check(++count <= MAX * MAX, 'Too many cells on first worksheet');
    if (a.r) [col, row] = point(a.r);
    else col++;
    include(col, row);
    const color = palette[Number(a.s || 0)];
    if (color) pixels.set(color, 4 * ((row - 1) * MAX + col - 1));
  });
  // Some exporters omit the dimension and store the transparent right and
  // bottom margins only as explicit column widths and row heights.
  if (!dimension && cols && rows) include(cols, rows);
  check(width && height, 'First worksheet has no cell range');
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = 4 * MAX * y;
    data.set(pixels.subarray(start, start + width * 4), y * width * 4);
  }
  return { width, height, data };
}

module.exports = { readCells };
