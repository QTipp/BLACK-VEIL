"""Builds the relay station guard's body: python3 guard_make.py [draft|finish|export|all]"""
import os, sys, subprocess, numpy as np, cv2, warnings; warnings.filterwarnings('ignore')
import sheet as S, ward_make as W
WORK = W.WORK; REG = 'GSHIRT GTROUSER GBOOT GHAND GVEST GWEB GPOUCH GCAP GBELT GRADIO GSOLE GMETAL GHOLSTER GLACE'.split(); R = {k: i for i, k in enumerate(REG)}
COL = dict(GSHIRT=(.0610, .0520, .0290), GTROUSER=(.0560, .0480, .0285), GBOOT=(.020, .0195, .0190), GHAND=(.300, .165, .110), GVEST=(.0520, .0460, .0270), GWEB=(.0235, .0225, .0180), GPOUCH=(.0600, .0520, .0300), GCAP=(.0560, .0480, .0285), GBELT=(.0140, .0140, .0145), GRADIO=(.0125, .0125, .0135), GSOLE=(.0190, .0185, .0180), GMETAL=(.040, .040, .042), GHOLSTER=(.0130, .0130, .0140), GLACE=(.0155, .0150, .0150))
ROU = dict(GSHIRT=.82, GTROUSER=.84, GBOOT=.58, GHAND=.58, GVEST=.80, GWEB=.76, GPOUCH=.80, GCAP=.82, GBELT=.58, GRADIO=.48, GSOLE=.76, GMETAL=.42, GHOLSTER=.50, GLACE=.7)
PART = dict(GSHIRT='torso', GTROUSER='leg', GBOOT='leg', GHAND='arm', GVEST='torso', GWEB='torso', GPOUCH='torso', GCAP='head', GBELT='leg', GRADIO='torso', GSOLE='leg', GMETAL='leg', GHOLSTER='leg', GLACE='leg')
WEV = dict(GSHIRT=1, GTROUSER=1, GBOOT=.1, GHAND=0, GVEST=.8, GWEB=.6, GPOUCH=.8, GCAP=1, GBELT=.4, GRADIO=0, GSOLE=0, GMETAL=0, GHOLSTER=.1, GLACE=.2)
def table(d): return np.array([d[k] for k in REG])
def shade(v, n, r):
    part = table(PART)[r].astype('<U6'); part[(r == R['GRADIO']) & (v[:, 1] > 1.64)] = 'head'; part[(r == R['GBELT']) & (v[:, 1] > 1.115)] = 'torso'; return table(COL)[r], table(ROU)[r], np.ones(len(v)), table(WEV)[r], np.zeros(len(v)), part
def decal(v, n, r, a): return np.tile([[.50, .50, .52]], (len(v), 1)), np.full(len(v), .75), np.zeros(len(v)), np.full(len(v), .4), np.zeros(len(v)), np.full(len(v), 'torso')
def inputs():
    D = W.inputs((40, 30)); q = [(.98, .176, .121, .130), (1.05, .158, .111, .119), (1.12, .166, .114, .118), (1.20, .180, .124, .123), (1.30, .199, .137, .134), (1.40, .207, .137, .139), (1.47, .190, .118, .128), (1.52, .150, .098, .108), (1.56, .105, .080, .090), (1.66, .08, .07, .08)]
    for k, i in (('GA', 1), ('GF', 2), ('GB', 3)): D[k] = S.lut([(p[0], p[i]) for p in q])
    return D
def run(*a): r = subprocess.run([WORK + '/guard', *a], capture_output=True, text=True); print(r.stdout[-1800:], r.stderr[-500:])
def export(dst): import gamemesh; m = {k: np.array(a) for k, a in W.read(WORK + '/guard_game.bin').items()}; gamemesh.write(dst, 'guard', m, shade, decal)
if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if mode in ('draft', 'finish', 'all'): S.save_pack(WORK + '/guard.pack', inputs())
    if mode == 'draft': run('finish', WORK + '/guard.pack', WORK + '/guard_game.bin', '1024', '1.7')
    if mode in ('finish', 'all'): run('finish', WORK + '/guard.pack', WORK + '/guard_game.bin', '2048', '1')
    if mode in ('draft', 'export', 'all'): export(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ch/guard.bin'))
