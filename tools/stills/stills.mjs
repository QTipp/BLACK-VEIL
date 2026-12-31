// node tools/stills/stills.mjs work-dir   – renders raw stills, then run compose.py to finish them
import { serve, launch } from '../../test/dev/shot.mjs'; import path from 'node:path'; import fs from 'node:fs';
const out = process.argv[2], only = process.argv[3]?.split(','); fs.mkdirSync(out, { recursive: true }); const s = await serve(), b = await launch(); const p = await b.newPage({ viewport: { width: 1600, height: 1200 } }); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 300))); await p.goto(`http://localhost:${s.address().port}/tools/stills/stills.html`); await p.waitForFunction(() => window.ready || window.err, null, { timeout: 240000 }); const e = await p.evaluate(() => window.err); if (e) { console.log(e); process.exit(1); }
const L = [
  { name: 'brief', w: 1360, h: 1000, pos: [-9.6, 1.75, 15.2], look: [10.2, 4.7, -3], fov: 47, exp: 1.9, guards: 0, glow: { az: 1.95, el: .34, k: .9, r: [.40, .16] }, city: 1 },
  { name: 'laptop', w: 1120, h: 700, pos: [25.8, 2.7, -19.4], look: [13.0, 2.05, -25.3], fov: 33, exp: 1.7, sky: [.12, .13, .15], city: .5, chars: [{ f: 'locomote', a: [{ phase: .22, v: 1.2, stride: 1.4, k: 1, t: 0 }], p: [13.5, 0, -25.7], yaw: -92 }], spots: [{ p: [7.4, 3.3, -25.6], d: [1, -.30, .02], cos: .60, range: 20, c: [27, 26, 24], noShadow: false }] },
  { name: 'aerial', w: 1180, h: 540, pos: [-26, 46, 34], look: [11.9, 30.58, 5.26], fov: 27, exp: 2.5, plane: null, vig: .5, city: 1.2 },
  { name: 'strip', w: 1180, h: 270, pos: [-13, 1.8, 21], look: [16, 5.0, -4], fov: 19, exp: 1.7 },
  { name: 'gear-visor', gear: 'visorObj', w: 256, h: 256, pos: [.17, .155, .30], look: [0, .022, -.035], fov: 33 }, { name: 'gear-fibre', gear: 'fibre', w: 256, h: 256, pos: [.17, .26, .30], look: [.005, .025, .055], fov: 33 }, { name: 'gear-lure', gear: 'lure', w: 256, h: 256, pos: [0, .185, .10], look: [0, .012, .004], fov: 32 }, { name: 'gear-disruptor', gear: 'disruptor', w: 256, h: 256, pos: [-.10, .15, .30], look: [0, .068, 0], fov: 31 },
];
for (const c of L) { if (only && !only.includes(c.name)) continue; await p.setViewportSize({ width: Math.max(c.w, 300), height: Math.max(c.h, 300) }); const t = await p.evaluate(x => window.still(x), c); const el = await p.$('canvas'); await el.screenshot({ path: path.join(out, c.name + '.png') }); console.log(c.name, t); }
await b.close(); s.close();
