// Decal atlas layout (2048 x 2048). Painted by tools/textures/make_textures.py
const D = {}; const list = [
  // name, w, h
  ['num04', 512, 512], ['stripes', 512, 128], ['stripesW', 128, 512], ['stain1', 256, 512], ['stain2', 256, 512], ['stain3', 256, 512],
  ['leafA', 512, 512], ['oil', 512, 512], ['moss', 512, 128], ['line', 512, 64], ['warnHV', 128, 128], ['warnBolt', 128, 128],
  ['signMaint', 256, 64], ['signServer', 256, 64], ['signSecurity', 256, 64], ['signExit', 256, 64], ['signLoad', 256, 64], ['signNoEntry', 256, 96], ['signLocker', 256, 64], ['signRelay', 512, 128],
  ['arrow', 256, 256], ['label1', 64, 64], ['label2', 64, 64], ['label3', 128, 64], ['paper1', 128, 180], ['paper2', 128, 180], ['paper3', 180, 128],
  ['scrCCTV', 256, 160], ['scrPlan', 256, 160], ['scrWave', 256, 160], ['scrOff', 256, 160], ['scrLog', 256, 160], ['keypad', 64, 128], ['leds', 128, 32], ['blueprint', 256, 180], ['grime', 512, 256], ['cracks', 512, 512], ['num02', 256, 256], ['num07', 256, 256], ['stain4', 512, 512],
];
export const ATLAS = 2048;
{ // shelf pack, tallest first
  const s = list.slice().sort((a, b) => b[2] - a[2]); let x = 0, y = 0, sh = 0; const P = 4;
  for (const [n, w, h] of s) { if (x + w + P > ATLAS) { x = 0; y += sh + P; sh = 0; } D[n] = { x, y, w, h }; x += w + P; sh = Math.max(sh, h); if (y + h > ATLAS) throw new Error('decal atlas overflow ' + n); }
}
export const DECALS = D;
