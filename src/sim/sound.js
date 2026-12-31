// Noise model. Loudness is the radius in metres at which an attentive guard hears an event in a quiet space.
export const SURF = { concrete: 1, wet: 1.12, tile: 1.2, carpet: .32, grate: 1.7, metal: 1.55, soil: .75, gravel: 1.3, wood: 1.1, glass: 2.3 };
export const STEP = { crouch: 1.15, slow: 2.0, walk: 4.4, run: 10.5, drag: 2.6, carry: 3.6, ladder: 1.7 };
export const LOUD = { doorOpen: 4.8, doorSlow: 1.1, doorSlam: 9, shot: 9.5, impact: 7.5, lamp: 9.5, camera: 8, body: 3.6, takedown: 1.7, vault: 3, lure: 14, land: 4, guardShot: 30, switch: 2.2, breaker: 6 };
// constant noise sources that hide footsteps: [x, y, z, radius, strength 0..1]
export const MASKS = [[4.55, 1, -25.6, 7.5, .62], [6.5, 1, -33.6, 6.5, .38], [-3.9, 2, -25.4, 5, .22], [4.2, 7.5, -3.4, 5, .25], [-3.6, 4, -17.5, 5, .35], [-1.6, 4, -24.6, 5, .35]];
export function masking(p, outdoor) { let m = outdoor ? .36 : 0; for (const s of MASKS) { const d = Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]); if (d < s[3]) m = Math.max(m, s[4] * (1 - d / s[3] * .6)); } return m; }
// how loud the event is for a listener: 0 = silent, 1 = right next to it
export function heard(space, ev, ear, sense = 1) { const d = Math.hypot(ev.p[0] - ear[0], (ev.p[1] - ear[1]) * 1.3, ev.p[2] - ear[2]); let r = ev.r * sense; if (d > r) return 0; const w = space.walls([ev.p[0], ev.p[1] + .4, ev.p[2]], ear); r *= Math.pow(.58, w); r *= 1 - ev.mask; return d < r ? 1 - d / r : 0; }
