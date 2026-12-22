'use strict';

// Minimal static PNG codec. Keep samples in straight RGBA, including RGB under zero alpha.
const zlib = require('node:zlib');
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const channels = [1, 0, 3, 1, 2, 0, 4];

function check(ok, message) {
  if (!ok) throw new Error('PNG: ' + message);
}

function checkSize(width, height) {
  check(Number.isSafeInteger(width) && Number.isSafeInteger(height) && width > 0 && height > 0,
    'width and height must be positive integers');
  check(width <= 131072 && height <= 131072 && width * height <= 33554432,
    'image exceeds 33,554,432 pixels or 131,072 pixels on a side');
}

// Older Node versions lack zlib.crc32.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n;
});
function crc32(bytes) {
  if (zlib.crc32) return zlib.crc32(bytes);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
  return (~crc) >>> 0;
}

function paeth(left, up, corner) {
  const p = left + up - corner;
  const a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

// Reverse filtering before unpacking sub-byte samples. Buffer writes wrap modulo 256.
function unfilter(row, prev, step, filter) {
  check(filter <= 4, 'unknown scanline filter ' + filter);
  if (!filter) return;
  for (let i = 0; i < row.length; i++) {
    const left = i >= step ? row[i - step] : 0;
    const up = prev ? prev[i] : 0;
    switch (filter) {
      case 1: row[i] += left; break;
      case 2: row[i] += up; break;
      case 3: row[i] += (left + up) >>> 1; break;
      case 4: row[i] += paeth(left, up, prev && i >= step ? prev[i - step] : 0); break;
    }
  }
}

function readPng(buffer) {
  check(buffer instanceof Uint8Array, 'expected a PNG byte buffer');
  check(buffer.length <= 192 * 1024 * 1024, 'file exceeds 192 MiB');
  if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  check(buffer.subarray(0, 8).equals(signature), 'invalid file signature');

  let width, height, depth, type, palette, transparency;
  let ended = false, closedData = false;
  const parts = [];
  for (let pos = 8; pos < buffer.length;) {
    check(pos + 12 <= buffer.length, 'truncated chunk header');
    const length = buffer.readUInt32BE(pos);
    const name = buffer.toString('latin1', pos + 4, pos + 8);
    const end = pos + 8 + length;
    check(/^[A-Za-z]{4}$/.test(name), 'invalid chunk name');
    check(end + 4 <= buffer.length, 'truncated ' + name + ' chunk');
    check(crc32(buffer.subarray(pos + 4, end)) === buffer.readUInt32BE(end), 'bad CRC in ' + name);
    const bytes = buffer.subarray(pos + 8, end);
    check(width || name === 'IHDR', 'missing initial IHDR');
    if (parts.length && name !== 'IDAT') closedData = true;
    switch (name) {
      case 'IHDR':
        check(pos === 8 && length === 13, 'invalid or duplicate IHDR');
        width = bytes.readUInt32BE(0);
        height = bytes.readUInt32BE(4);
        checkSize(width, height);
        depth = bytes[8];
        type = bytes[9];
        check(channels[type] && (depth === 8 || ((type === 0 || type === 3) && [1, 2, 4].includes(depth))),
          'unsupported color type or bit depth; convert to 8-bit RGBA');
        check(bytes[10] === 0 && bytes[11] === 0, 'unsupported compression or filter method');
        check(bytes[12] === 0, 'convert interlaced images to non-interlaced PNG first');
        break;
      case 'PLTE':
        check(!palette && !transparency && !parts.length && type !== 0 && type !== 4 &&
          length && length % 3 === 0 && length <= 3 * (1 << depth), 'invalid PLTE');
        palette = bytes;
        break;
      case 'tRNS':
        check(!parts.length && !transparency && ((type === 0 && length === 2) ||
          (type === 2 && length === 6) || (type === 3 && palette && length && length <= palette.length / 3)),
          'invalid transparency chunk');
        transparency = bytes;
        break;
      case 'IDAT':
        check(!closedData && parts.length < 131072, 'nonconsecutive or excessive IDAT chunks');
        check(type !== 3 || palette, 'missing palette');
        parts.push(bytes);
        break;
      case 'IEND':
        check(!length && end + 4 === buffer.length, 'invalid IEND or trailing data');
        ended = true;
        break;
      default:
        check(name[0] === name[0].toLowerCase(), 'unsupported critical chunk ' + name);
    }
    pos = end + 4;
  }
  check(ended && parts.length, 'missing IDAT or IEND');

  const step = channels[type];
  const stride = 1 + Math.ceil(width * step * depth / 8);
  const expected = stride * height;
  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(parts), { maxOutputLength: expected });
  } catch (error) {
    throw new Error('PNG: invalid compressed image data (' + error.message + ')');
  }
  check(raw.length === expected, 'incorrect scanline length');
  const data = new Uint8ClampedArray(width * height * 4);
  const mask = (1 << depth) - 1;
  const key = transparency && type !== 3 ? transparency.readUInt16BE(0) : -1;
  const green = transparency && type === 2 ? transparency.readUInt16BE(2) : -1;
  const blue = transparency && type === 2 ? transparency.readUInt16BE(4) : -1;
  let prev;
  for (let y = 0; y < height; y++) {
    const start = y * stride;
    const row = raw.subarray(start + 1, start + stride);
    unfilter(row, prev, step, raw[start]);
    prev = row;
    if (type === 6) {
      data.set(row, y * width * 4);
      continue;
    }
    for (let x = 0, out = y * width * 4; x < width; x++, out += 4) {
      const i = x * step;
      const sample = depth === 8 ? row[i] : (row[(x * depth) >>> 3] >>> (8 - depth - (x * depth % 8))) & mask;
      if (type === 3) {
        const offset = 3 * sample;
        check(offset < palette.length, 'palette index out of range');
        data[out] = palette[offset];
        data[out + 1] = palette[offset + 1];
        data[out + 2] = palette[offset + 2];
        data[out + 3] = transparency?.[sample] ?? 255;
      } else if (type === 2) {
        data[out] = sample;
        data[out + 1] = row[i + 1];
        data[out + 2] = row[i + 2];
        data[out + 3] = sample === key && row[i + 1] === green && row[i + 2] === blue ? 0 : 255;
      } else {
        data[out] = data[out + 1] = data[out + 2] = sample * 255 / mask;
        data[out + 3] = type === 4 ? row[i + 1] : sample === key ? 0 : 255;
      }
    }
  }
  return { width, height, data };
}

function chunk(name, bytes = Buffer.alloc(0)) {
  const out = Buffer.alloc(12 + bytes.length);
  out.writeUInt32BE(bytes.length, 0);
  out.write(name, 4, 4, 'ascii');
  out.set(bytes, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}

function writePng({ width, height, data }, scale = 1) {
  checkSize(width, height);
  check(Number.isSafeInteger(scale) && scale > 0, 'scale must be a positive integer');
  const w = width * scale, h = height * scale;
  checkSize(w, h);
  check(data?.length === width * height * 4, 'expected exactly four RGBA bytes per pixel');
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header[8] = 8;
  header[9] = 6;

  // Filter zero preserves repeated byte patterns in pixel art. Duplicate complete rows vertically.
  const stride = 1 + w * 4;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < height; y++) {
    const row = y * scale * stride;
    let out = row + 1;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      for (let n = 0; n < scale; n++) {
        raw[out++] = data[i];
        raw[out++] = data[i + 1];
        raw[out++] = data[i + 2];
        raw[out++] = data[i + 3];
      }
    }
    for (let n = 1; n < scale; n++) raw.copy(raw, row + n * stride, row, row + stride);
  }
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND')]);
}

module.exports = { readPng, writePng };
