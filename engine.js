// Pixel Sheet | Local RGBA resampling and indexed-color reduction.
(function () {
  'use strict';

  const weights = [0.299, 0.587, 0.114];

  function integer(n, lo, hi, name) {
    if (!Number.isInteger(n) || n < lo || n > hi) {
      throw new RangeError(name + ' must be an integer in [' + lo + ', ' + hi + ']');
    }
    return n;
  }

  function distance(r, g, b) {
    return weights[0] * r * r + weights[1] * g * g + weights[2] * b * b;
  }

  // Intersect source pixels with each output rectangle in integer coordinates.
  // Both passes weight each intersection by opacity. The second picks an
  // actual sample near the local mean, avoiding blended edge colors.
  function sample(src, w, h, threshold) {
    const { width: sw, height: sh, data } = src;
    const result = new Uint8ClampedArray(4 * w * h);
    const minCoverage = threshold * sw * sh;
    for (let y = 0; y < h; ++y) {
      const top = y * sh, bottom = top + sh;
      const y0 = Math.floor(top / h), y1 = Math.ceil(bottom / h);
      for (let x = 0; x < w; ++x) {
        const left = x * sw, right = left + sw;
        const x0 = Math.floor(left / w), x1 = Math.ceil(right / w);
        let mass = 0, r = 0, g = 0, b = 0, best = Infinity, selected = -1;
        for (let pass = 0; pass < 2; ++pass) {
          for (let j = y0; j < y1; ++j) {
            const dy = Math.min((j + 1) * h, bottom) - Math.max(j * h, top);
            for (let i = x0; i < x1; ++i) {
              const k = (j * sw + i) * 4;
              if (data[k + 3] === 0) continue;
              const dx = Math.min((i + 1) * w, right) - Math.max(i * w, left);
              const weight = dx * dy * data[k + 3];
              if (pass === 0) {
                mass += weight;
                r += weight * data[k];
                g += weight * data[k + 1];
                b += weight * data[k + 2];
              } else {
                const error = distance(r - data[k], g - data[k + 1], b - data[k + 2]);
                const score = (error + 1) / Math.sqrt(weight);
                if (score < best) {
                  best = score;
                  selected = k;
                }
              }
            }
          }
          if (mass === 0 || mass < minCoverage) break;
          if (pass === 0) {
            r /= mass;
            g /= mass;
            b /= mass;
          }
        }
        if (selected < 0) continue;
        const dest = (y * w + x) * 4;
        result[dest] = data[selected];
        result[dest + 1] = data[selected + 1];
        result[dest + 2] = data[selected + 2];
        result[dest + 3] = 255;
      }
    }
    return result;
  }

  // A square-root frequency weight keeps sparse details such as eyes or
  // highlights competitive against large, almost-flat regions.
  function cluster(items) {
    const mean = [0, 0, 0], variance = [0, 0, 0];
    let mass = 0;
    for (const point of items) {
      const weight = Math.sqrt(point.count);
      mass += weight;
      for (let c = 0; c < 3; ++c) mean[c] += weight * point.rgb[c];
    }
    for (let c = 0; c < 3; ++c) mean[c] /= mass;
    for (const point of items) {
      for (let c = 0; c < 3; ++c) {
        variance[c] += weights[c] * Math.sqrt(point.count) * (point.rgb[c] - mean[c]) ** 2;
      }
    }
    const score = items.length > 1 ? Math.max(...variance) : 0;
    return { items, mean, mass, score, axis: variance.indexOf(score) };
  }

  function nearest(point, centers) {
    const [r, g, b] = point.rgb;
    let best = Infinity, index = 0;
    for (let i = 0; i < centers.length; ++i) {
      const c = centers[i];
      const error = distance(r - c[0], g - c[1], b - c[2]);
      if (error < best) {
        best = error;
        index = i;
      }
    }
    return index;
  }

  function buildPalette(points, limit) {
    const groups = [cluster(points)];
    while (groups.length < limit) {
      let next = 0;
      for (let j = 1; j < groups.length; ++j) {
        if (groups[j].score > groups[next].score) next = j;
      }
      const { items, mass, score, axis } = groups[next];
      if (!score) break;
      items.sort((a, b) => a.rgb[axis] - b.rgb[axis]);
      let i = 0, sum = 0;
      while (sum < mass / 2 && i < items.length - 1) sum += Math.sqrt(items[i++].count);
      groups[next] = cluster(items.slice(0, i));
      groups.push(cluster(items.slice(i)));
    }
    let centers = groups.map(g => g.mean);
    for (let pass = 0; pass < 3; ++pass) {
      const members = centers.map(() => []);
      for (const p of points) members[nearest(p, centers)].push(p);
      centers = members.filter(g => g.length).map(group => {
        const mean = cluster(group).mean;
        if (pass < 2) return mean;
        const candidates = group.map(p => p.rgb);
        return candidates[nearest({ rgb: mean }, candidates)];
      });
    }
    return centers;
  }

  function reduce(data, colors) {
    // Start lossless. Bound memory for high-entropy images with 5-bit bins.
    const key = (i, mask) => ((data[i] & mask) << 16) |
      ((data[i + 1] & mask) << 8) | (data[i + 2] & mask);
    const histogram = new Map();
    let mask = 255;
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const id = key(i, mask), point = histogram.get(id);
      if (point) ++point.count;
      else histogram.set(id, { count: 1, rgb: [data[i], data[i + 1], data[i + 2]] });
      if (histogram.size > 32768) {
        mask = 248;
        histogram.clear();
        i = -4;
      }
    }
    if (mask === 255 && histogram.size <= colors) return;
    const points = Array.from(histogram.values());
    const palette = buildPalette(points, colors);
    for (const point of points) point.color = palette[nearest(point, palette)];
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const c = histogram.get(key(i, mask)).color;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
    }
  }

  function convert(source, options = {}) {
    const sw = integer(source.width, 1, 65536, 'source width');
    const sh = integer(source.height, 1, 65536, 'source height');
    const { data } = source;
    if (!(data instanceof Uint8ClampedArray || data instanceof Uint8Array) ||
        data.length !== 4 * sw * sh) {
      throw new TypeError('Input must contain exactly four RGBA bytes per pixel');
    }
    const width = integer(options.width ?? sw, 1, 4096, 'width');
    const height = integer(options.height ?? sh, 1, 4096, 'height');
    const colors = integer(options.colors ?? 32, 2, 128, 'colors');
    const threshold = integer(options.threshold ?? 128, 0, 255, 'threshold');
    const out = sample(source, width, height, threshold);
    reduce(out, colors);
    return { width, height, data: out };
  }

  const api = { convert };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.PixelEngine = api;
})();
