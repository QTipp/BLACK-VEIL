// The campaign as the menus see it. Later missions stay unnamed until their data exists.
// To add one: give it an id, a loader for its mission/layout modules, its assets folder and a title backdrop.
export const CAMPAIGN = [
  { n: 1, id: 'm01', name: 'DEAD SIGNAL', place: 'PRAGUE', year: 2032, backdrop: 'prague' }, ...Array.from({ length: 9 }, (_, i) => ({ n: i + 2, locked: true })),
];
// the title and menu show the place the player has reached
export const BACKDROPS = { prague: { set: 'title', weather: 'storm' } };
export const reached = save => { let m = CAMPAIGN[0]; for (const c of CAMPAIGN) { if (c.locked) break; m = c; if (!save.d[c.id]?.done) break; } return m; };
