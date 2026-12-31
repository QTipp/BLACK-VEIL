// MISSION 01 – DEAD SIGNAL. Shared layout data: used by the level builder (geometry, light bake)
// and by the game at run time (doors, circuits, cameras, interactions).
// Metres. +X east, +Y up, +Z south. Building south-west corner is the origin.

export const UP = 3.6; // upper level floor height

// axis: 'x' = door leaf lies along X (wall runs east-west); 'z' = wall runs north-south.
// x/z: centre of the opening. hinge: -1/+1 which end the hinge is on. swing: direction (+1/-1) the leaf opens along the wall normal.
export const DOORS = [
  { id: 'front', axis: 'x', x: 3.3, z: -0.2, y: 0, w: 2.0, h: 2.4, double: true, style: 'entrance', swing: -1, zones: ['yardC', 'lobby'], name: 'Main entrance' },
  { id: 'inner', axis: 'x', x: 4.4, z: -7.0, y: 0, w: 1.1, h: 2.2, style: 'num04', hinge: -1, swing: -1, zones: ['lobby', 'corridor'], name: 'Service corridor' },
  { id: 'locker', axis: 'z', x: 6.1, z: -10.6, y: 0, w: 1.0, h: 2.2, style: 'plain', hinge: 1, swing: 1, zones: ['corridor', 'locker'], name: 'Locker room' },
  { id: 'hallS', axis: 'x', x: 4.4, z: -15.2, y: 0, w: 1.1, h: 2.2, style: 'glazed', hinge: -1, swing: -1, zones: ['corridor', 'hall'], name: 'Switch hall' },
  { id: 'maintE', axis: 'z', x: 2.7, z: -14.25, y: 0, w: .95, h: 2.2, style: 'stripe', hinge: -1, swing: -1, zones: ['corridor', 'maint'], name: 'Maintenance' },
  { id: 'maintX', axis: 'x', x: -4.4, z: -13.2, y: 0, w: 1.0, h: 2.2, style: 'stripe', hinge: -1, swing: -1, lock: 'inside', openFrom: -1, zones: ['west', 'maint'], name: 'Service door' },
  { id: 'serverW', axis: 'z', x: 0.2, z: -30.9, y: 0, w: 1.05, h: 2.2, style: 'stripe', hinge: -1, swing: 1, zones: ['maint', 'server'], name: 'Server room' },
  { id: 'serverS', axis: 'x', x: 6.5, z: -28.8, y: 0, w: 1.1, h: 2.2, style: 'stripe', hinge: 1, swing: -1, lock: 'card', zones: ['hall', 'server'], name: 'Server room' },
  { id: 'exit', axis: 'z', x: 12.8, z: -33.0, y: 0, w: 1.1, h: 2.2, style: 'push', hinge: 1, swing: 1, lock: 'inside', openFrom: -1, zones: ['server', 'terrace'], name: 'Fire exit' },
  { id: 'roof', axis: 'z', x: 0.2, z: -21.4, y: UP, w: 1.0, h: 2.15, style: 'plain', hinge: -1, swing: 1, zones: ['roofW', 'hall'], name: 'Gantry access' },
  { id: 'office', axis: 'x', x: 4.4, z: -7.0, y: UP, w: 1.0, h: 2.2, style: 'glazed', hinge: 1, swing: 1, zones: ['office', 'upper'], name: 'Security office' },
];
// open passages (no door leaf)
export const ARCHES = [
  { id: 'hallW', axis: 'z', x: 0.2, z: -18.3, y: 0, w: 2.0, h: 2.6 },
  { id: 'gantryS', axis: 'x', x: 4.4, z: -15.2, y: UP, w: 1.2, h: 2.3 },
  { id: 'roll', axis: 'z', x: 12.8, z: -25.4, y: 0, w: 4.2, h: 3.4 },
];
// light circuits: groups of lamps that share a switch or breaker
export const CIRCUITS = {
  yard: { groups: ['doorL', 'yardE'], label: 'Yard lighting', box: { x: 2.44, y: 1.15, z: -10.4, yaw: -Math.PI / 2 } },
  ladder: { groups: ['ladderL'], label: 'Service lamp' },
  lobby: { groups: ['lobby1', 'lobby2'], label: 'Lobby lights', sw: { x: 5.35, y: 1.15, z: -6.78, yaw: 0 } },
  corridor: { groups: ['corr1', 'corr2'], label: 'Corridor lights', sw: { x: 5.88, y: 1.15, z: -8.1, yaw: -Math.PI / 2 } },
  locker: { groups: ['lock1', 'lock2'], label: 'Locker room lights', sw: { x: 6.32, y: 1.15, z: -9.7, yaw: Math.PI / 2 } },
  hall: { groups: ['hall1', 'hall2', 'hall3', 'hall4'], label: 'Hall lights', box: { x: 0.42, y: 1.15, z: -16.4, yaw: Math.PI / 2 } },
  maint: { groups: ['mnt1', 'mnt2', 'mnt3', 'mntC'], label: 'Passage lights', sw: { x: -5.78, y: 1.15, z: -14.5, yaw: Math.PI / 2 } },
  alley: { groups: ['alley1', 'alley2', 'alley3', 'load'], label: 'Alley lighting', box: { x: 12.58, y: 1.15, z: -22.4, yaw: -Math.PI / 2 } },
  terrace: { groups: ['terr1', 'terr2'], label: 'Terrace lighting' },
  server: { groups: ['srvC', 'srvD'], label: 'Server room lights', sw: { x: 7.45, y: 1.15, z: -29.02, yaw: Math.PI } },
  terminal: { groups: ['srvT'], label: 'Terminal feed' },
  office: { groups: ['off1', 'off2'], label: 'Office lights', sw: { x: 5.3, y: UP + 1.15, z: -6.78, yaw: 0 } },
  upper: { groups: ['upp'], label: 'Upper corridor lights', sw: { x: 5.88, y: UP + 1.15, z: -7.9, yaw: -Math.PI / 2 } },
};
export const CCTV = [
  { id: 'cam1', x: 1.05, y: 2.95, z: 0.02, yaw: 0, sweep: [-.75, .75], pitch: .42, range: 15, zone: 'yardC' },
  { id: 'cam2', x: 13.02, y: 3.0, z: -19.0, yaw: Math.PI / 2, sweep: [-1.0, .55], pitch: .4, range: 14, zone: 'alleyB' },
  { id: 'cam3', x: 9.4, y: 3.05, z: -15.42, yaw: Math.PI, sweep: [-.8, .8], pitch: .42, range: 13, zone: 'hall' },
  { id: 'cam4', x: 12.58, y: 2.9, z: -36.6, yaw: -Math.PI / 2, sweep: [-.7, .7], pitch: .4, range: 11, zone: 'server' },
];
export const LADDER = { x: -0.35, z: -13.0, y0: 0, y1: UP, yaw: 0 }; // on the annex south wall, faces +Z
export const TERMINAL = { x: 9.35, z: -34.6, yaw: -Math.PI / 2 };
export const FUSE = { x: -5.8, z: -17.6, yaw: Math.PI / 2 };
export const EXTRACT = { x: 22.6, z: -40.4 };
