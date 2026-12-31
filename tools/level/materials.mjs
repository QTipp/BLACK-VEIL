// Surface library. set: H = 1024px hero array, S = 512px standard array, A = 512px cut-out (alpha tested) layers.
// scale = metres per texture repeat, albedo = average diffuse colour used by the light baker,
// trans = how much light passes through (cut-outs, glass).
const m = (set, layer, scale, albedo, o = {}) => ({ set, layer, scale, albedo, trans: 0, ...o });
export const MATERIALS = {
  // hero
  concrete:   m('H', 0, 3.0, [.23, .235, .24]),
  panel:      m('H', 1, 3.2, [.22, .225, .23]),
  slab:       m('H', 2, 4.0, [.13, .135, .14], { floor: 1 }),
  floorIn:    m('H', 3, 4.0, [.15, .15, .15], { floor: 1 }),
  metalDark:  m('H', 4, 1.6, [.13, .137, .148]),
  ground:     m('H', 5, 2.5, [.09, .075, .055], { floor: 1 }),
  // standard
  crate:      m('S', 0, .8, [.14, .148, .125]),
  galv:       m('S', 1, 1.0, [.33, .34, .35]),
  steel:      m('S', 2, 1.5, [.09, .09, .095]),
  rubber:     m('S', 3, .5, [.035, .035, .038]),
  yellow:     m('S', 4, 1.0, [.52, .32, .05]),
  wood:       m('S', 5, .8, [.23, .16, .10]),
  tarp:       m('S', 6, 1.0, [.10, .105, .09]),
  fabric:     m('S', 7, .3, [.12, .12, .13]),
  plaster:    m('S', 8, 2.0, [.27, .27, .27]),
  tile:       m('S', 9, 1.2, [.12, .125, .13], { floor: 1 }),
  rack:       m('S', 10, .6, [.05, .05, .055]),
  louver:     m('S', 11, .4, [.12, .125, .13]),
  dish:       m('S', 12, 4.0, [.42, .44, .46]),
  carpet:     m('S', 13, .5, [.06, .065, .075], { floor: 1 }),
  bark:       m('S', 14, .8, [.07, .055, .045]),
  roof:       m('S', 15, 3.0, [.10, .10, .11], { floor: 1 }),
  plain:      m('S', 16, 1.0, [.5, .5, .5]),
  brushed:    m('S', 17, .3, [.40, .41, .42]),
  cabinet:    m('S', 18, 1.2, [.17, .18, .185]),
  // cut-outs
  chain:      m('A', 19, .30, [.10, .10, .11], { alpha: 1, blend: 1, trans: .72, two: 1 }),
  grating:    m('A', 20, .50, [.10, .10, .11], { alpha: 1, blend: 1, trans: .45, two: 1 }),
  leaves:     m('A', 21, 1.0, [.05, .075, .03], { alpha: 1, trans: .45, two: 1 }),
  lattice:    m('A', 22, 2.0, [.07, .07, .08], { alpha: 1, blend: 1, trans: .7, two: 1 }),
  grass:      m('A', 23, 1.0, [.05, .07, .03], { alpha: 1, trans: .5, two: 1 }),
  mesh:       m('A', 24, .24, [.10, .10, .11], { alpha: 1, blend: 1, trans: .5, two: 1 }),
  // special
  emissive:   m('S', 16, 1.0, [.6, .6, .6], { emissive: 1 }),
  glass:      m('G', 0, 1.0, [.1, .1, .1], { glass: 1, trans: .86, two: 1 }),
  decal:      m('D', 0, 1.0, [.3, .3, .3], { decal: 1, trans: 1 }),
};
export const LAYERS_H = 6, LAYERS_S = 25;
