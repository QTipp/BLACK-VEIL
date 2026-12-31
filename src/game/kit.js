// Everything that is loaded once and shared by the title, the menu, the cinematic and the missions.
import { Renderer, QUALITY } from '../engine/renderer.js'; import { World } from '../engine/world.js'; import { CharModel } from '../engine/character.js'; import { Rain, Glows, Beams, Particles, Panels } from '../engine/fx.js'; import { m4, quat } from '../core/math.js';
export const SKY_MUL = [.29, .31, .345];
export class Kit {
  constructor(canvas, quality, base = 'assets/') { this.base = base; this.R = new Renderer(canvas, quality, {}); this.models = {}; this.imgs = new Map(); }
  img(u) { return new Promise((r, j) => { const i = new Image(); i.decoding = 'async'; i.onload = () => r(i); i.onerror = () => j(new Error('Could not load ' + u)); i.src = this.base + u; }); }
  async bin(u) { const r = await fetch(this.base + u); if (!r.ok) throw new Error('Could not load ' + u); return r.arrayBuffer(); }
  async load(onProgress) {
    const R = this.R; const W = { tex: 24, world: 22, sky: 6, chars: 40, env: 8 }; const total = Object.values(W).reduce((a, b) => a + b); const done = { tex: 0, world: 0, sky: 0, chars: 0, env: 0 }; const tick = (k, f) => { done[k] = f; onProgress?.(Object.keys(W).reduce((s, q) => s + W[q] * done[q], 0) / total); }; const img = u => this.img(u); let n = 0; const NT = 62;
    const mats = R.loadMaterials(img, () => tick('tex', Math.min(1, ++n / NT))); const world = (async () => { const w = await World.load(await this.bin('m01/world.bin')); tick('world', .5); await R.loadWorld(w, img, 'm01'); w.baseMul = SKY_MUL.slice(); tick('world', 1); return w; })(); const sky = R.loadSky(img).then(s => (tick('sky', 1), s));
    const list = [['ward', 'ward', 'ward'], ['face', 'ward_face', 'ward_face'], ['desk', 'ward_desk', 'ward'], ['guard', 'guard', 'guard'], ['guard_head', 'guard_head', 'guard_head'], ['guard_head2', 'guard_head2', 'guard_head2']]; let c = 0; const chars = Promise.all(list.map(async ([k, f, t]) => { this.models[k] = await CharModel.load(R, await this.bin(`ch/${f}.bin`), img, t); tick('chars', ++c / list.length); }));
    this.pvs = await this.bin('m01/pvs.json').then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => null); await mats; this.world = await world; this.sky = await sky; await chars; this.fx = { beams: new Beams(R), glows: new Glows(R), rain: new Rain(R, this.world), parts: new Particles(R), panels: new Panels(R) }; const Z = this.world.zoneIdx; this.zTitle = Z.title; this.zRoom = Z.room; this.vis = { title: this.mask(z => z.name === 'title'), room: this.mask(z => z.name === 'room'), mission: this.mask(z => z.name !== 'title' && z.name !== 'room') }; this.tick = tick; return this;
  }
  mask(f) { const v = {}; this.world.zones.forEach(z => { v[z.id] = f(z); }); return v; }
  // zones worth drawing from a point: precomputed sight lines with doors shut, widened through every open door
  visible(cam, player, doors) {
    const w = this.world, Z = w.zoneIdx; if (!this.pvs) return this.vis.mission; const a = w.zones[w.zoneAt(cam)].name, b = w.zones[w.zoneAt(player)].name; let key = a + b; for (const d of doors) key += d.o > .012 ? 1 : 0; if (this.vk === key) return this.vm; this.vk = key; const V = new Set(['far', a, b]); const add = n => { V.add(n); for (const q of this.pvs[n] || []) V.add(q); }; add(a); add(b); for (let i = 0; i < 2; i++) for (const d of doors) if (d.o > .012 && (V.has(d.zones[0]) || V.has(d.zones[1]))) { add(d.zones[0]); add(d.zones[1]); } const m = {}; for (const n of V) if (Z[n] !== undefined) m[Z[n]] = true; m[Z.title] = m[Z.room] = false; return this.vm = m;
  }
  // reflection probes: a small cube map per area
  captureEnv() {
    const R = this.R, w = this.world, sc = this.scene('mission'); sc.fx = []; sc.rain = 0; w.updateLight(); const at = { yardC: [4, 2.2, 6], alleyA: [17, 2, -8], hall: [6.5, 2.4, -22.2], lobby: [6, 1.8, -3.6], corridor: [4.4, 1.7, -11], locker: [9.5, 1.6, -11.6], maint: [-3.8, 1.7, -23], server: [6.5, 1.7, -33], office: [6.5, 5.2, -2], upper: [4.4, 5.2, -11], terrace: [18, 2, -36] }; for (const [n, p] of Object.entries(at)) R.captureEnv(sc, p, w.zoneIdx[n]); R.envDefault = R.env[w.zoneIdx.yardC]; const t = this.scene('title'); t.fx = []; t.rain = 0; R.captureEnv(t, SETP([-1, 1.6, -5]), this.zTitle); const r = this.scene('room'); r.fx = []; r.rain = 0; R.captureEnv(r, [-200.2, 1.3, .4], this.zRoom); this.tick?.('env', 1);
  }
  scene(kind) { const v = this.vis[kind]; return { world: this.world, sky: this.sky, objects: [], casters: [], spots: [], sprites: [], key: null, plane: null, rain: kind === 'room' ? 0 : 1, fx: [this.fx.beams, this.fx.glows, this.fx.rain, this.fx.parts, this.fx.panels], visible: () => v, skyMul: SKY_MUL, cityMul: .9, flash: [0, 0, 0], kind }; }
  obj(name, m, ex = {}) { return { gpu: this.world.obj[name], m, light: ex.light || { amb: [.02, .03, .05], ambDir: [0, 1, 0], lights: [] }, zone: -1, shadow: false, ...ex }; }
  free() { this.R.g.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
// the title set lives in its own frame: x right, -z ahead of the title camera
const SY = -77 * Math.PI / 180, C = Math.cos(SY), S = Math.sin(SY); export const SET_YAW = SY, SET_Y = 30;
export const SETP = p => [-400 + p[0] * C + p[2] * S, SET_Y + p[1], -p[0] * S + p[2] * C], SETD = p => [p[0] * C + p[2] * S, p[1], -p[0] * S + p[2] * C];
export const setLight = l => ({ amb: l.amb, ambDir: SETD(l.ambDir), lights: l.lights.map(q => ({ g: 0, dl: 1, ...q, dir: SETD(q.dir) })) });
export { QUALITY, m4, quat };
