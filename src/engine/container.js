// Reads 'BVP1' containers written by tools/level/pack.mjs. Works in browsers and in Node.
const EL = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, f32: Float32Array };
export async function inflate(buf, rawLen) {
  if (typeof DecompressionStream !== 'undefined') { try { const ds = new DecompressionStream('deflate-raw'); const out = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer()); if (out.length === rawLen) return out; } catch { /* fall through to the built-in decoder */ } }
  return inflateSync(new Uint8Array(buf), rawLen);
}
// compact inflate for older Safari
function inflateSync(src, n) {
  const out = new Uint8Array(n); let ip = 0, op = 0, bb = 0, bc = 0; const bits = k => { while (bc < k) { bb |= src[ip++] << bc; bc += 8; } const v = bb & ((1 << k) - 1); bb >>>= k; bc -= k; return v; };
  const build = L => { const c = new Uint16Array(16), o = new Uint16Array(16), s = new Uint16Array(L.length); for (const l of L) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) o[i] = o[i - 1] + c[i - 1]; for (let i = 0; i < L.length; i++) if (L[i]) s[o[L[i]]++] = i; return { c, s }; };
  const sym = t => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.c[l]; if (code - c < first) return t.s[idx + (code - first)]; idx += c; first = (first + c) << 1; code <<= 1; } throw new Error('inflate'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  let last = 0, fl = null, fd = null; while (!last) { last = bits(1); const t = bits(2); if (t === 0) { bb = 0; bc = 0; const l = src[ip] | src[ip + 1] << 8; ip += 4; out.set(src.subarray(ip, ip + l), op); ip += l; op += l; continue; } let lt, dt; if (t === 1) { if (!fl) { const L = new Uint8Array(288); L.fill(8, 0, 144); L.fill(9, 144, 256); L.fill(7, 256, 280); L.fill(8, 280); fl = build(L); fd = build(new Uint8Array(30).fill(5)); } lt = fl; dt = fd; } else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4; const O = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], C = new Uint8Array(19); for (let i = 0; i < nc; i++) C[O[i]] = bits(3); const ct = build(C), L = new Uint8Array(nl + nd); for (let i = 0; i < nl + nd;) { const s = sym(ct); if (s < 16) L[i++] = s; else { let p = 0, r; if (s === 16) { p = L[i - 1]; r = 3 + bits(2); } else r = s === 17 ? 3 + bits(3) : 11 + bits(7); while (r--) L[i++] = p; } } lt = build(L.subarray(0, nl)); dt = build(L.subarray(nl)); } for (;;) { let s = sym(lt); if (s < 256) { out[op++] = s; continue; } if (s === 256) break; s -= 257; const l = LB[s] + bits(LE[s]); const d = sym(dt); const di = DB[d] + bits(DE[d]); for (let i = 0; i < l; i++) { out[op] = out[op - di]; op++; } } } return out;
}
export async function readContainer(ab) {
  const u8 = new Uint8Array(ab); if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'BVP1') throw new Error('not a BVP1 container'); const n = new DataView(ab).getUint32(4, true); const raw = await inflate(ab.slice(8), n);
  const jl = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true); const { meta, dir } = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + jl))); const base = 4 + jl; const data = {};
  for (const e of dir) { const src = raw.subarray(base + e.off, base + e.off + e.len); data[e.name] = e.type === 'raw' ? src.slice() : decode(src, e); } return { meta, data };
}
function decode(src, e) {
  const A = new EL[e.el](e.count), st = e.stride, cnt = e.count / st, bs = A.BYTES_PER_ELEMENT;
  for (let c = 0; c < st; c++) { let p = 0; const b0 = c * bs * cnt; for (let i = 0; i < cnt; i++) { let z = src[b0 + i]; if (bs > 1) z |= src[b0 + cnt + i] << 8; if (bs > 2) z = (z | src[b0 + 2 * cnt + i] << 16 | src[b0 + 3 * cnt + i] << 24) >>> 0; p = (p + ((z >>> 1) ^ -(z & 1))) | 0; A[i * st + c] = p; } } return A;
}
