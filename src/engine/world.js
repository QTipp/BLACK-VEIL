// Runtime level: static geometry per zone, lamp-group colours, light probes, visibility.
import { readContainer } from './container.js';
import { clamp } from '../core/math.js';
export const lum = c => c[0] * .3 + c[1] * .55 + c[2] * .15;
export class World {
  constructor(meta, data) {
    this.meta = meta; this.data = data; this.zones = meta.zones; this.groups = meta.groups; this.nG = meta.groups.length; this.doors = [];
    this.level = new Float32Array(this.nG).fill(1); this.doorOpen = new Float32Array(32); this.baseMul = [1, 1, 1];
    this.zoneIdx = {}; this.zones.forEach((z, i) => { z.id = i; this.zoneIdx[z.name] = i; z.G = new Float32Array(24); z.Em = new Float32Array(9).fill(1); });
    this.zoneLamps = this.zones.map((z, i) => { const m = {}; for (const l of meta.lights) if (l.zone === i && l.lamp && !this.groups[l.group].fixed) m[l.group] = (m[l.group] || 0) + l.power; return Object.entries(m).map(([g, p]) => [+g, p]); });
    this.pr = meta.probes; this.pb = data.probes; this._tmp = new Float32Array(this.nG * 4);
  }
  static async load(ab) { const { meta, data } = await readContainer(ab); return new World(meta, data); }
  groupId(n) { return this.groups.findIndex(g => g.name === n); }
  zoneAt(p) { for (const z of this.zones) for (const b of z.boxes) if (p[0] >= b[0] && p[1] >= b[1] && p[2] >= b[2] && p[0] <= b[3] && p[1] <= b[4] && p[2] <= b[5]) return z.id; return this.zones.length - 1; }
  updateLight() { // per zone colours for the 8 light-map channels
    const nG = this.nG; for (const z of this.zones) { const G = z.G, E = z.Em; E[0] = 1; for (let s = 0; s < 8; s++) { const id = z.slots[s]; let r = 0, g = 0, b = 0, lv = 1; if (id >= 0 && id < nG) { lv = this.level[id]; const c = this.groups[id].color; r = c[0] * lv; g = c[1] * lv; b = c[2] * lv; } else if (id >= nG) { const d = id - nG, dr = this.doors[d], o = this.doorOpen[d]; lv = o; if (o > .001 && dr) { const other = this.zoneIdx[dr.zones[0]] === z.id ? this.zoneIdx[dr.zones[1]] : this.zoneIdx[dr.zones[0]]; let w = 0; for (const [gi, p] of this.zoneLamps[other]) { const c = this.groups[gi].color, q = p * this.level[gi]; r += c[0] * q; g += c[1] * q; b += c[2] * q; w += p; } if (w) { r *= o / w; g *= o / w; b *= o / w; } } } G[s * 3] = r; G[s * 3 + 1] = g; G[s * 3 + 2] = b; E[s + 1] = lv; } }
  }
  // probe lookup: ambient + strongest lamps at a point. Same data drives rendering of characters and guard vision.
  probe(p, zone, out) {
    const P = this.pr, B = this.pb, nG = this.nG, T = this._tmp; T.fill(0); const fx = clamp((p[0] - P.x) / P.sp, 0, P.nx - 1.001), fz = clamp((p[2] - P.z) / P.sp, 0, P.nz - 1.001); let iy = 0; while (iy < P.y.length - 2 && p[1] > P.y[iy + 1]) iy++; const fy = clamp((p[1] - P.y[iy]) / (P.y[iy + 1] - P.y[iy])); const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    let W = 0; const amb = [0, 0, 0], ad = [0, 0, 0]; for (let pass = 0; pass < 2 && W < .02; pass++) { W = 0; T.fill(0); amb.fill(0); ad.fill(0); for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2; let w = (a ? tx : 1 - tx) * (b ? tz : 1 - tz) * (c ? fy : 1 - fy); if (w < .001) continue; const o = ((iy + c) * P.nz * P.nx + (iz + b) * P.nx + ix + a) * 40; if (!B[o + 1]) continue; if (pass === 0 && B[o] !== zone) continue; if (pass === 1) w *= .5; W += w; const r = B[o + 2] / 255, g = B[o + 3] / 255, bl = B[o + 4] / 255; const R = r * r * 1.5, Gg = g * g * 1.5, Bb = bl * bl * 1.5; amb[0] += R * w; amb[1] += Gg * w; amb[2] += Bb * w; const l = (R * .3 + Gg * .55 + Bb * .15) * w; ad[0] += s8(B[o + 5]) * l; ad[1] += s8(B[o + 6]) * l; ad[2] += s8(B[o + 7]) * l; for (let q = 0; q < 6; q++) { const e = o + 8 + q * 5, id = B[e]; if (id === 255) break; const v = B[e + 1] / 255, L = v * v * 8 * w; T[id * 4] += L; T[id * 4 + 1] += s8(B[e + 2]) * L; T[id * 4 + 2] += s8(B[e + 3]) * L; T[id * 4 + 3] += s8(B[e + 4]) * L; } } }
    const iw = W > 0 ? 1 / W : 0; for (let q = 0; q < 3; q++) { amb[q] *= iw * this.baseMul[q]; ad[q] *= iw; } const al = lum(amb) || 1e-6; out.amb = amb; out.ambDir = [ad[0] / al, ad[1] / al, ad[2] / al]; out.lights.length = 0; let total = al; for (let g = 0; g < nG; g++) { const L = T[g * 4] * iw * this.level[g]; if (L < .0008) continue; const c = this.groups[g].color; const x = T[g * 4 + 1], y = T[g * 4 + 2], z = T[g * 4 + 3], m = Math.hypot(x, y, z) || 1e-6; const e = L * lum(c); total += e * 2; out.lights.push({ g, e, dir: [x / m, y / m, z / m], dl: clamp(m / T[g * 4]), col: [c[0] * L, c[1] * L, c[2] * L] }); } out.lights.sort((a, b) => b.e - a.e); out.total = total; return out;
  }
}
const s8 = b => (b > 127 ? b - 256 : b) / 127;
