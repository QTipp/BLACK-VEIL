// Binary container shared by build tools and the runtime loader (src/engine/container.js).
// layout: 'BVP1' | u32 rawLength | deflate( u32 jsonLength | json | sections... )
import zlib from 'node:zlib';
const T = { Uint8Array: 'u8', Int8Array: 'i8', Uint16Array: 'u16', Int16Array: 'i16', Uint32Array: 'u32', Float32Array: 'f32' };
export function encodeDelta(a, stride) { // per-component delta, then byte planes: squeezes well with deflate
  const n = a.length, bs = a.BYTES_PER_ELEMENT, bits = bs * 8, mask = bits === 32 ? 0xffffffff : (1 << bits) - 1; const out = Buffer.alloc(n * bs); const cnt = n / stride;
  for (let c = 0; c < stride; c++) { let p = 0; for (let i = 0; i < cnt; i++) { const v = a[i * stride + c] & mask; let d = (v - p) & mask; p = v; const half = bits === 32 ? 0x80000000 : 1 << (bits - 1); const sd = bits === 32 ? (d | 0) : (d >= half ? d - (mask + 1) : d); const z = ((sd << 1) ^ (sd >> 31)) >>> 0; for (let b = 0; b < bs; b++) out[(c * bs + b) * cnt + i] = (z >>> (8 * b)) & 255; } }
  return { type: 'delta', el: T[a.constructor.name], stride, count: n, bytes: out };
}
export function packContainer(meta, secs) {
  let off = 0; const dir = secs.map(s => { const d = s.data; const e = { name: s.name, type: d.type, el: d.el || 'u8', stride: d.stride || 1, count: d.count ?? d.bytes.length, off, len: d.bytes.length }; off += d.bytes.length; return e; });
  const json = Buffer.from(JSON.stringify({ meta, dir })); const head = Buffer.alloc(4); head.writeUInt32LE(json.length); const raw = Buffer.concat([head, json, ...secs.map(s => Buffer.from(s.data.bytes))]);
  const z = zlib.deflateRawSync(raw, { level: 9 }); const h = Buffer.alloc(8); h.write('BVP1'); h.writeUInt32LE(raw.length, 4); return Buffer.concat([h, z]);
}
