// BLACK VEIL light baker.
// Reads a level dump, traces direct light, sky, moon and bounced light per light group,
// and writes light-map planes, per-vertex light, light probes and rain exposure.
// Every lamp group is stored separately so lamps can be switched or destroyed at run time.
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <string>
#include <thread>
#include <atomic>
#include <algorithm>
#include <chrono>
#include <cstdint>
using namespace std;
struct V3 { float x, y, z; V3(float a = 0, float b = 0, float c = 0) : x(a), y(b), z(c) {} };
static inline V3 operator+(V3 a, V3 b) { return V3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V3 operator-(V3 a, V3 b) { return V3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V3 operator*(V3 a, float s) { return V3(a.x * s, a.y * s, a.z * s); }
static inline V3 operator*(V3 a, V3 b) { return V3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return V3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float len(V3 a) { return sqrtf(dot(a, a)); }
static inline V3 norm(V3 a) { float l = len(a); return l > 0 ? a * (1 / l) : a; }
struct Rng { uint64_t s; Rng(uint64_t x) : s(x * 0x9E3779B97F4A7C15ull + 0x1234567) { u(); u(); } inline uint32_t u() { s ^= s >> 12; s ^= s << 25; s ^= s >> 27; return (uint32_t)((s * 0x2545F4914F6CDD1Dull) >> 32); } inline float f() { return (u() >> 8) * (1.f / 16777216.f); } };

struct Mat { float r, g, b, trans; int flags; };           // 1 noshadow 2 two-sided 4 emissive
struct Tri { uint32_t a, b, c; uint16_t mat; int16_t zone; int16_t door; int16_t chart; };
struct Chart { V3 o, u, v, n; float w, h, d; int px, py, pw, ph, zone; };
struct Light { int type, group; V3 p, dir, ax, ay; float r, power, c0, c1, omni, range; int zone; };
struct Zone { int indoor; };
static vector<V3> P, N; static vector<float> LU; static vector<int> VK, VZ; // VK: 0 chart 1 vertex-lit
static vector<Tri> T; static vector<Mat> M; static vector<Chart> C; static vector<Light> L; static vector<Zone> Zs; static vector<int> doorZA, doorZB; static vector<V3> doorC;
static vector<V3> gcol; static int ATL, nG, nD, SL = 8, nTot; static vector<int> slots; // zone*SL -> group id (or -1). ids >= nG are door spills
static int slotOf(int z, int g) { for (int i = 0; i < SL; i++) if (slots[z * SL + i] == g) return i; return -1; }

// ---------------- BVH ----------------
struct Node { float lo[3], hi[3]; int l, n; };
static vector<Node> B; static vector<int> I; struct PT { V3 a, e1, e2; }; static vector<PT> PTs; static vector<int> PI;
static void build() {
  int n = 0; I.clear(); for (size_t i = 0; i < T.size(); i++) if (!(M[T[i].mat].flags & 1)) I.push_back(i); n = I.size();
  vector<V3> lo(T.size()), hi(T.size()), ce(T.size()); for (int i : I) { V3 a = P[T[i].a], b = P[T[i].b], c = P[T[i].c]; lo[i] = V3(min(a.x, min(b.x, c.x)), min(a.y, min(b.y, c.y)), min(a.z, min(b.z, c.z))); hi[i] = V3(max(a.x, max(b.x, c.x)), max(a.y, max(b.y, c.y)), max(a.z, max(b.z, c.z))); ce[i] = (lo[i] + hi[i]) * .5f; }
  B.clear(); B.reserve(n * 2); B.push_back(Node()); struct S { int node, s, e; }; vector<S> st{{0, 0, n}};
  while (!st.empty()) {
    S s = st.back(); st.pop_back(); float bl[3] = {1e30f, 1e30f, 1e30f}, bh[3] = {-1e30f, -1e30f, -1e30f}, cl[3] = {1e30f, 1e30f, 1e30f}, ch[3] = {-1e30f, -1e30f, -1e30f};
    for (int i = s.s; i < s.e; i++) { float *a = &lo[I[i]].x, *b = &hi[I[i]].x, *c = &ce[I[i]].x; for (int k = 0; k < 3; k++) { bl[k] = min(bl[k], a[k]); bh[k] = max(bh[k], b[k]); cl[k] = min(cl[k], c[k]); ch[k] = max(ch[k], c[k]); } }
    Node &nd = B[s.node]; for (int k = 0; k < 3; k++) { nd.lo[k] = bl[k]; nd.hi[k] = bh[k]; } int cnt = s.e - s.s;
    int bax = -1, bb = 0; float best = 1e30f; const int NB = 16;
    if (cnt > 4) for (int ax = 0; ax < 3; ax++) { float ext = ch[ax] - cl[ax]; if (ext < 1e-6f) continue; struct Bin { float lo[3], hi[3]; int n; } bin[NB]; for (auto &q : bin) { q.n = 0; for (int k = 0; k < 3; k++) q.lo[k] = 1e30f, q.hi[k] = -1e30f; } float sc = NB / ext * .9999f; for (int i = s.s; i < s.e; i++) { int id = I[i]; int q = (int)(((&ce[id].x)[ax] - cl[ax]) * sc); Bin &bn = bin[q]; bn.n++; for (int k = 0; k < 3; k++) { bn.lo[k] = min(bn.lo[k], (&lo[id].x)[k]); bn.hi[k] = max(bn.hi[k], (&hi[id].x)[k]); } }
      auto area = [](float *a, float *b) { float x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; return x < 0 ? 0.f : x * y + y * z + z * x; }; float ra[NB]; int rn[NB]; float rl[3] = {1e30f, 1e30f, 1e30f}, rh[3] = {-1e30f, -1e30f, -1e30f}; int c = 0; for (int q = NB - 1; q > 0; q--) { c += bin[q].n; for (int k = 0; k < 3; k++) rl[k] = min(rl[k], bin[q].lo[k]), rh[k] = max(rh[k], bin[q].hi[k]); ra[q] = area(rl, rh); rn[q] = c; }
      float ll[3] = {1e30f, 1e30f, 1e30f}, lh[3] = {-1e30f, -1e30f, -1e30f}; c = 0; for (int q = 0; q < NB - 1; q++) { c += bin[q].n; for (int k = 0; k < 3; k++) ll[k] = min(ll[k], bin[q].lo[k]), lh[k] = max(lh[k], bin[q].hi[k]); if (!c || !rn[q + 1]) continue; float cost = area(ll, lh) * c + ra[q + 1] * rn[q + 1]; if (cost < best) { best = cost; bax = ax; bb = q; } } }
    if (bax < 0) { nd.l = s.s; nd.n = cnt; continue; }
    float sc = NB / (ch[bax] - cl[bax]) * .9999f; auto mid = partition(I.begin() + s.s, I.begin() + s.e, [&](int id) { return (int)(((&ce[id].x)[bax] - cl[bax]) * sc) <= bb; }); int m = mid - I.begin(); if (m == s.s || m == s.e) m = (s.s + s.e) / 2;
    int li = B.size(); B.push_back(Node()); B.push_back(Node()); B[s.node].l = li; B[s.node].n = 0; st.push_back({li, s.s, m}); st.push_back({li + 1, m, s.e});
  }
  PTs.resize(n); for (int i = 0; i < n; i++) { V3 a = P[T[I[i]].a]; PTs[i] = {a, P[T[I[i]].b] - a, P[T[I[i]].c] - a}; }
}
struct Hit { float t, u, v; int tri; bool back; };
static inline bool slab(const Node &n, const V3 &o, const V3 &id, float tmax, float &tn) { float x0 = (n.lo[0] - o.x) * id.x, x1 = (n.hi[0] - o.x) * id.x, y0 = (n.lo[1] - o.y) * id.y, y1 = (n.hi[1] - o.y) * id.y, z0 = (n.lo[2] - o.z) * id.z, z1 = (n.hi[2] - o.z) * id.z; float a = max(max(min(x0, x1), min(y0, y1)), max(min(z0, z1), 0.f)), b = min(min(max(x0, x1), max(y0, y1)), min(max(z0, z1), tmax)); tn = a; return a <= b; }
static inline V3 inv(V3 d) { auto f = [](float x) { return fabsf(x) < 1e-9f ? (x < 0 ? -1e9f : 1e9f) : 1.f / x; }; return V3(f(d.x), f(d.y), f(d.z)); }
static bool closest(V3 o, V3 d, float tmax, Hit &h, Rng &r, int noDoor = -1) {
  V3 id = inv(d); int st[64], sp = 0; st[sp++] = 0; h.t = tmax; h.tri = -1; float tn;
  while (sp) { const Node &n = B[st[--sp]]; if (!slab(n, o, id, h.t, tn)) continue; if (n.n) { for (int i = n.l; i < n.l + n.n; i++) { const PT &t = PTs[i]; V3 pv = cross(d, t.e2); float det = dot(t.e1, pv); if (fabsf(det) < 1e-12f) continue; float iv = 1 / det; V3 tv = o - t.a; float u = dot(tv, pv) * iv; if (u < 0 || u > 1) continue; V3 q = cross(tv, t.e1); float v = dot(d, q) * iv; if (v < 0 || u + v > 1) continue; float tt = dot(t.e2, q) * iv; if (tt < 1e-4f || tt >= h.t) continue; const Tri &tr = T[I[i]]; if (tr.door >= 0 && tr.door == noDoor) continue; const Mat &m = M[tr.mat]; if (m.trans > 0 && r.f() < m.trans) continue; h.t = tt; h.u = u; h.v = v; h.tri = I[i]; h.back = det < 0; } }
    else { float a, b; bool ha = slab(B[n.l], o, id, h.t, a), hb = slab(B[n.l + 1], o, id, h.t, b); if (ha && hb) { if (a < b) { st[sp++] = n.l + 1; st[sp++] = n.l; } else { st[sp++] = n.l; st[sp++] = n.l + 1; } } else if (ha) st[sp++] = n.l; else if (hb) st[sp++] = n.l + 1; } }
  return h.tri >= 0;
}
static float visible(V3 o, V3 d, float tmax, int noDoor = -1) {
  V3 id = inv(d); int st[64], sp = 0; st[sp++] = 0; float tn, tr = 1;
  while (sp) { const Node &n = B[st[--sp]]; if (!slab(n, o, id, tmax, tn)) continue; if (n.n) { for (int i = n.l; i < n.l + n.n; i++) { const PT &t = PTs[i]; V3 pv = cross(d, t.e2); float det = dot(t.e1, pv); if (fabsf(det) < 1e-12f) continue; float iv = 1 / det; V3 tv = o - t.a; float u = dot(tv, pv) * iv; if (u < 0 || u > 1) continue; V3 q = cross(tv, t.e1); float v = dot(d, q) * iv; if (v < 0 || u + v > 1) continue; float tt = dot(t.e2, q) * iv; if (tt < 1e-4f || tt >= tmax) continue; const Tri &q2 = T[I[i]]; if (q2.door >= 0 && q2.door == noDoor) continue; tr *= M[q2.mat].trans; if (tr < .02f) return 0; } } else { st[sp++] = n.l; st[sp++] = n.l + 1; } }
  return tr;
}
// ---------------- sky ----------------
static V3 moonDir = norm(V3(.62f, .62f, -.48f)); static V3 moonCol(.055f, .085f, .15f); static float skyGain = 1.f;
static V3 sky(V3 d) {
  float up = max(0.f, d.y); V3 c = V3(.020f, .034f, .062f) * (.55f + .9f * up); float o = max(0.f, dot(d, moonDir)); c = c + V3(.10f, .165f, .28f) * (powf(o, 6.f) * .55f) + V3(.02f, .03f, .05f) * (o * .5f);
  float hz = expf(-fabsf(d.y) * 9.f); float east = .35f + .65f * max(0.f, d.x); c = c + V3(.085f, .050f, .024f) * (hz * east); if (d.y < 0) c = c * .25f; return c * skyGain;
}
static inline void basis(V3 n, V3 &a, V3 &b) { a = fabsf(n.y) < .99f ? norm(cross(V3(0, 1, 0), n)) : V3(1, 0, 0); b = cross(n, a); }
// ---------------- lighting accumulators: base rgb + SL groups + dominant direction ----------------
struct Acc { float b[3]; float g[8]; float d[3]; float dl; };
static vector<float> dirB, dirG, indB, indG, nxtB, nxtG, D3, wetA; static vector<uint8_t> valid; // atlas (then vertices appended)
static size_t NT, NS; // atlas texels, total samples (atlas + verts)
static inline V3 gl(int g) { return g < nG ? gcol[g] : V3(1, .56f, .2f); }
static inline float lum(V3 c) { return c.x * .3f + c.y * .55f + c.z * .15f; }
// direct light from light l at point p/n. returns irradiance/pi-style value, accumulates direction
static float directOne(const Light &l, V3 p, V3 n, Rng &r, int ns, V3 &dsum, int noDoor, bool sphere = false) {
  V3 dc = l.p - p; float d2 = dot(dc, dc); if (d2 > l.range * l.range) return 0; if (!sphere && dot(dc, n) < -(l.r + len(l.ax) + len(l.ay))) return 0;
  float sum = 0; int nx = ns, ny = 1; if (l.type == 0) { nx = max(1, (int)lroundf(ns * .75f)); ny = max(1, ns / nx); }
  float jx = r.f(), jy = r.f();
  for (int i = 0; i < ns; i++) {
    V3 q; if (l.type == 0) { float a = fmodf((i + jx) / ns + 0.f, 1.f) * 2 - 1, b = fmodf(i * .618034f + jy, 1.f) * 2 - 1; q = l.p + l.ax * a + l.ay * b; } else { float z = 1 - 2 * fmodf((i + jx) / ns, 1.f), ph = 6.2831853f * fmodf(i * .618034f + jy, 1.f), s = sqrtf(max(0.f, 1 - z * z)); q = l.p + V3(cosf(ph) * s, z, sinf(ph) * s) * l.r; }
    V3 d = q - p; float dd = len(d); d = d * (1 / dd); float cs = sphere ? 1.f : dot(d, n); if (cs <= 0) continue; float e = l.power / max(.04f, dd * dd);
    if (l.type == 0) { float cl = -dot(d, l.dir); e *= max(0.f, cl) * (1 - l.omni) + l.omni * (cl > -.35f ? 1.f : 0.f); } else if (l.type == 2) { float cl = -dot(d, l.dir); float s = (cl - l.c1) / (l.c0 - l.c1); s = s < 0 ? 0 : s > 1 ? 1 : s; e *= s * s * (3 - 2 * s); }
    if (e < 1e-5f) continue; float vis = visible(p, d, dd - .02f, noDoor); if (vis <= 0) continue; float w = e * vis; sum += w * cs; dsum = dsum + d * (w * cs / ns);
  }
  return sum / ns;
}
static inline size_t texAt(const Chart &c, float a, float b) { int x = (int)(a * c.d), y = (int)(b * c.d); x = x < 0 ? 0 : x >= c.pw ? c.pw - 1 : x; y = y < 0 ? 0 : y >= c.ph ? c.ph - 1 : y; return (size_t)(c.py + y) * ATL + c.px + x; }
// radiosity leaving hit point (albedo * irradiance), per receiver zone slot set
static void hitRad(const Hit &h, V3 o, V3 d, int rz, float w, float *b, float *g, V3 &dsum, bool useInd) {
  const Tri &t = T[h.tri]; const Mat &m = M[t.mat]; if (h.back && !(m.flags & 2)) return; if (t.zone < 0) return; float al = (m.r + m.g + m.b) / 3; float lb[3] = {0, 0, 0}, lg[8] = {0};
  if (t.chart >= 0) { const Chart &c = C[t.chart]; V3 p = o + d * h.t - c.o; size_t i = texAt(c, dot(p, c.u), dot(p, c.v)); for (int k = 0; k < 3; k++) lb[k] = dirB[i * 3 + k] + (useInd ? indB[i * 3 + k] : 0); for (int k = 0; k < SL; k++) lg[k] = dirG[i * SL + k] + (useInd ? indG[i * SL + k] : 0); }
  else { float ww[3] = {1 - h.u - h.v, h.u, h.v}; uint32_t v[3] = {t.a, t.b, t.c}; for (int q = 0; q < 3; q++) { size_t i = NT + v[q]; for (int k = 0; k < 3; k++) lb[k] += ww[q] * (dirB[i * 3 + k] + (useInd ? indB[i * 3 + k] : 0)); for (int k = 0; k < SL; k++) lg[k] += ww[q] * (dirG[i * SL + k] + (useInd ? indG[i * SL + k] : 0)); } }
  float e = 0; b[0] += lb[0] * m.r * w; b[1] += lb[1] * m.g * w; b[2] += lb[2] * m.b * w; e += (lb[0] * .3f + lb[1] * .55f + lb[2] * .15f) * al * w;
  int hz = t.zone; for (int k = 0; k < SL; k++) if (lg[k] > 0) { int gid = slots[hz * SL + k]; if (gid < 0) continue; int s = hz == rz ? k : slotOf(rz, gid); float v = lg[k] * al * w; if (s >= 0) g[s] += v; else if (gid < nG) { V3 c = gl(gid) * v; b[0] += c.x; b[1] += c.y; b[2] += c.z; } e += v * lum(gl(gid)); }
  dsum = dsum + d * e;
}
struct Smp { V3 p, n; int zone; bool ok; };
static vector<int> texChart; // atlas -> chart
static Smp sampleAt(size_t i) { Smp s; s.ok = false; if (i < NT) { int c = texChart[i]; if (c < 0) return s; const Chart &ch = C[c]; int x = i % ATL - ch.px, y = i / ATL - ch.py; s.p = ch.o + ch.u * ((x + .5f) / ch.d) + ch.v * ((y + .5f) / ch.d); s.n = ch.n; s.zone = ch.zone; s.ok = true; } else { size_t v = i - NT; if (VK[v] != 1) return s; s.p = P[v]; s.n = N[v]; s.zone = VZ[v]; s.ok = s.zone >= 0; } return s; }
static int NTH = 2; template <class F> static void par(size_t n, F f, const char *lab) { auto t0 = chrono::steady_clock::now(); atomic<size_t> c{0}; const size_t G = 2048; vector<thread> th; for (int t = 0; t < NTH; t++) th.emplace_back([&]() { for (;;) { size_t s = c.fetch_add(G); if (s >= n) break; for (size_t i = s; i < min(n, s + G); i++) f(i); } }); for (auto &x : th) x.join(); printf("  %-14s %.1fs\n", lab, chrono::duration<double>(chrono::steady_clock::now() - t0).count()); fflush(stdout); }
static V3 cosHemi(V3 n, V3 a, V3 b, float u, float v) { float r = sqrtf(u), ph = 6.2831853f * v; float x = r * cosf(ph), y = r * sinf(ph), z = sqrtf(max(0.f, 1 - u)); return a * x + b * y + n * z; }

int main(int argc, char **argv) {
  if (argc < 3) { puts("baker in.geo outprefix [direct] [gather] [bounces] [vgather]"); return 1; }
  int ND = argc > 3 ? atoi(argv[3]) : 12, NGa = argc > 4 ? atoi(argv[4]) : 96, NB = argc > 5 ? atoi(argv[5]) : 2, NVG = argc > 6 ? atoi(argv[6]) : 160; NTH = max(1u, thread::hardware_concurrency());
  FILE *f = fopen(argv[1], "rb"); auto ri = [&]() { int32_t v; if (fread(&v, 4, 1, f) != 1) exit(2); return v; }; auto rf = [&]() { float v; if (fread(&v, 4, 1, f) != 1) exit(2); return v; }; auto rv = [&]() { V3 v; v.x = rf(); v.y = rf(); v.z = rf(); return v; };
  ATL = ri(); int nv = ri(), nt = ri(), nc = ri(), nl = ri(), nz = ri(); nG = ri(); nD = ri(); int nm = ri(); SL = ri(); { moonDir = norm(rv()); moonCol = rv(); skyGain = rf(); }
  P.resize(nv); N.resize(nv); VK.resize(nv); VZ.resize(nv); for (auto &p : P) p = rv(); for (auto &p : N) p = rv(); for (auto &p : VK) p = ri(); for (auto &p : VZ) p = ri();
  T.resize(nt); for (auto &t : T) { t.a = ri(); t.b = ri(); t.c = ri(); t.mat = ri(); t.zone = ri(); t.door = ri(); t.chart = ri(); } M.resize(nm); for (auto &m : M) { m.r = rf(); m.g = rf(); m.b = rf(); m.trans = rf(); m.flags = ri(); }
  C.resize(nc); for (auto &c : C) { c.o = rv(); c.u = rv(); c.v = rv(); c.n = rv(); c.w = rf(); c.h = rf(); c.d = rf(); c.px = ri(); c.py = ri(); c.pw = ri(); c.ph = ri(); c.zone = ri(); }
  L.resize(nl); for (auto &l : L) { l.type = ri(); l.group = ri(); l.p = rv(); l.dir = rv(); l.ax = rv(); l.ay = rv(); l.r = rf(); l.power = rf(); l.c0 = rf(); l.c1 = rf(); l.omni = rf(); l.range = rf(); l.zone = ri(); if (l.range <= 0) l.range = min(60.f, sqrtf(l.power / .0035f)); }
  Zs.resize(nz); for (auto &z : Zs) z.indoor = ri(); gcol.resize(nG); for (auto &g : gcol) g = rv(); doorZA.resize(nD); doorZB.resize(nD); doorC.resize(nD); for (int i = 0; i < nD; i++) { doorZA[i] = ri(); doorZB[i] = ri(); doorC[i] = rv(); } vector<int> fixedG(nG); for (auto &x : fixedG) x = ri();
  int gx = ri(), gz = ri(), gy = ri(); float ox = rf(), oz = rf(), sp = rf(); vector<float> gyv(gy); for (auto &y : gyv) y = rf(); vector<int> pz(gx * gy * gz); for (auto &q : pz) q = ri(); fclose(f); nTot = nG + nD;
  build(); printf("tris %d nodes %zu charts %d lights %d zones %d groups %d doors %d\n", nt, B.size(), nc, nl, nz, nG, nD); NT = (size_t)ATL * ATL; NS = NT + nv;
  texChart.assign(NT, -1); for (int c = 0; c < nc; c++) for (int y = 0; y < C[c].ph; y++) for (int x = 0; x < C[c].pw; x++) texChart[(size_t)(C[c].py + y) * ATL + C[c].px + x] = c;
  // ---- choose the strongest groups per zone (fixed groups always fold into the base layer)
  slots.assign(nz * SL, -1); { vector<vector<double>> en(nz, vector<double>(nTot, 0.0)); vector<int> cntz(nz, 0); vector<size_t> pick; Rng r(77); vector<vector<size_t>> byz(nz); for (int k = 0; k < 900000; k++) { size_t i = (size_t)(((uint64_t)r.u() << 16 | (r.u() & 0xffff)) % NS); Smp s = sampleAt(i); if (!s.ok || byz[s.zone].size() >= 700) continue; byz[s.zone].push_back(i); }
    for (int z = 0; z < nz; z++) for (size_t i : byz[z]) { Smp s = sampleAt(i); V3 p = s.p + s.n * .02f, dd; for (auto &l : L) { double e = directOne(l, p, s.n, r, 3, dd, -1); en[z][l.group] += min(e, 3.0) * (fixedG[l.group] ? 0 : 1); } V3 a, b; basis(s.n, a, b); for (int q = 0; q < 24; q++) { V3 d = cosHemi(s.n, a, b, r.f(), r.f()); Hit h; if (closest(p, d, 80, h, r) && !h.back) { V3 hp = p + d * (h.t - .01f); const Tri &t = T[h.tri]; V3 hn = norm(cross(P[t.b] - P[t.a], P[t.c] - P[t.a])); for (auto &l : L) if (!fixedG[l.group]) en[z][l.group] += directOne(l, hp, hn, r, 1, dd, -1) * .2 / 24; } } }
    for (int d = 0; d < nD; d++) { en[doorZA[d]][nG + d] = 1e6; en[doorZB[d]][nG + d] = 1e6; }
    for (int z = 0; z < nz; z++) { vector<int> id(nTot); for (int i = 0; i < nTot; i++) id[i] = i; sort(id.begin(), id.end(), [&](int a, int b) { return en[z][a] > en[z][b]; }); int nd = 0; for (int i = 0, s = 0; i < nTot && s < SL; i++) { if (en[z][id[i]] < 1e-3 * max<size_t>(1, byz[z].size())) break; if (id[i] >= nG) { if (nd >= SL - 4) continue; nd++; } slots[z * SL + s++] = id[i]; } printf("  zone %2d:", z); for (int s = 0; s < SL; s++) printf(" %d", slots[z * SL + s]); puts(""); } }
  dirB.assign(NS * 3, 0); dirG.assign(NS * SL, 0); indB.assign(NS * 3, 0); indG.assign(NS * SL, 0); D3.assign(NS * 3, 0); wetA.assign(NS, 0); valid.assign(NS, 0);
  // ---- direct
  par(NS, [&](size_t i) { Smp s = sampleAt(i); if (!s.ok) return; Rng r(i * 2 + 1); V3 p = s.p + s.n * .012f; V3 ds; valid[i] = 1; int ns = i < NT ? ND : ND * 3 / 2;
    for (auto &l : L) { V3 dd; float e = directOne(l, p, s.n, r, l.type == 0 ? ns : max(4, ns / 2), dd, -1); if (e <= 0) continue; int sl = fixedG[l.group] ? -1 : slotOf(s.zone, l.group); if (sl >= 0) dirG[i * SL + sl] += e; else { V3 c = gcol[l.group] * e; dirB[i * 3] += c.x; dirB[i * 3 + 1] += c.y; dirB[i * 3 + 2] += c.z; } ds = ds + dd * lum(gcol[l.group]); }
    float m = 0; for (int q = 0; q < 6; q++) { V3 d = norm(moonDir + V3(r.f() - .5f, r.f() - .5f, r.f() - .5f) * .22f); float c = dot(d, s.n); if (c > 0) m += c * visible(p, d, 400) / 6; } dirB[i * 3] += moonCol.x * m; dirB[i * 3 + 1] += moonCol.y * m; dirB[i * 3 + 2] += moonCol.z * m; ds = ds + moonDir * (m * lum(moonCol));
    // rain exposure
    if (!Zs[s.zone].indoor) { float w = 0; V3 ax = norm(V3(.12f, 1, .05f) + s.n * (s.n.y > .5f ? 0.f : .45f)); V3 a, b; basis(ax, a, b); for (int q = 0; q < 8; q++) { float u = r.f(), v = r.f(); V3 d = norm(ax + (a * cosf(6.283f * v) + b * sinf(6.283f * v)) * (sqrtf(u) * .28f)); if (dot(d, s.n) > .02f) w += visible(p, d, 60) / 8; } wetA[i] = w; }
    D3[i * 3] = ds.x; D3[i * 3 + 1] = ds.y; D3[i * 3 + 2] = ds.z; }, "direct");
  // ---- door spill: extra light when each door stands open
  for (int d = 0; d < nD; d++) { int za = doorZA[d], zb = doorZB[d]; int sa = slotOf(za, nG + d), sb = slotOf(zb, nG + d); vector<size_t> ids; for (size_t i = 0; i < NS; i++) { if (!valid[i]) continue; Smp s = sampleAt(i); if ((s.zone == za && sa >= 0) || (s.zone == zb && sb >= 0)) { V3 q = s.p - doorC[d]; if (dot(q, q) < 11 * 11) ids.push_back(i); } }
    vector<const Light *> LA, LB; for (auto &l : L) { V3 q = l.p - doorC[d]; if (dot(q, q) > 14 * 14) continue; if (l.zone == za) LA.push_back(&l); if (l.zone == zb) LB.push_back(&l); }
    par(ids.size(), [&](size_t k) { size_t i = ids[k]; Smp s = sampleAt(i); Rng r(i * 3 + d * 7919 + 5); V3 p = s.p + s.n * .012f, dd; float e = 0; for (auto l : (s.zone == za ? LB : LA)) e += directOne(*l, p, s.n, r, 8, dd, d) - 0.f; 
      // one bounce through the opening
      V3 a, b; basis(s.n, a, b); float in = 0; int ng = 20; V3 to = doorC[d] + V3(0, 1.1f, 0) - s.p; if (dot(to, to) < 49 && dot(norm(to), s.n) > -.3f) for (int q = 0; q < ng; q++) { V3 dr = cosHemi(s.n, a, b, r.f(), r.f()); Hit h; if (closest(p, dr, 14, h, r, d) && !h.back) { int hz = T[h.tri].zone; if (hz == (s.zone == za ? zb : za)) { float bb[3] = {0, 0, 0}, gg[8] = {0}; V3 du; hitRad(h, p, dr, hz, 1.f / ng, bb, gg, du, false); for (int c = 0; c < SL; c++) in += gg[c]; } } }
      dirG[i * SL + (s.zone == za ? sa : sb)] += e + in; }, "door spill"); }
  // ---- bounces
  for (int bn = 0; bn < NB; bn++) { nxtB.assign(NS * 3, 0); nxtG.assign(NS * SL, 0); bool last = bn == NB - 1; vector<float> dg(last ? NS * 3 : 0, 0.f); vector<uint8_t> bad(NS, 0);
    par(NS, [&](size_t i) { if (!valid[i]) return; Smp s = sampleAt(i); Rng r(i * 5 + bn * 1000003 + 9); V3 p = s.p + s.n * .012f, a, b; basis(s.n, a, b); int n = i < NT ? NGa : NVG; float bb[3] = {0, 0, 0}, gg[8] = {0}; V3 ds; int back = 0; int sq = (int)sqrtf((float)n); int nn = sq * sq; float w = 1.f / nn;
      for (int q = 0; q < nn; q++) { V3 d = cosHemi(s.n, a, b, (q % sq + r.f()) / sq, (q / sq + r.f()) / sq); Hit h; if (closest(p, d, 250, h, r)) { if (h.back && !(M[T[h.tri].mat].flags & 2)) { back++; continue; } hitRad(h, p, d, s.zone, w, bb, gg, ds, bn > 0); } else { V3 c = sky(d); bb[0] += c.x * w; bb[1] += c.y * w; bb[2] += c.z * w; ds = ds + d * (lum(c) * w); } }
      if (back > nn / 3) bad[i] = 1; for (int k = 0; k < 3; k++) nxtB[i * 3 + k] = bb[k]; for (int k = 0; k < SL; k++) nxtG[i * SL + k] = gg[k]; if (last) { dg[i * 3] = ds.x; dg[i * 3 + 1] = ds.y; dg[i * 3 + 2] = ds.z; } }, "gather");
    if (last) for (size_t i = 0; i < NS * 3; i++) D3[i] += dg[i]; for (size_t i = 0; i < NS; i++) if (bad[i]) valid[i] = 0;
    // smooth the noisy bounce inside each chart
    for (int pass = 0; pass < 2; pass++) for (int ax = 0; ax < 2; ax++) { vector<float> tb(nxtB.begin(), nxtB.begin() + NT * 3), tg(nxtG.begin(), nxtG.begin() + NT * SL); par(NT, [&](size_t i) { int c = texChart[i]; if (c < 0 || !valid[i]) return; const Chart &ch = C[c]; int x = i % ATL, y = i / ATL; float w = 0, sb[3] = {0, 0, 0}, sg[8] = {0}; for (int k = -3; k <= 3; k++) { int xx = x + (ax ? 0 : k * (pass + 1)), yy = y + (ax ? k * (pass + 1) : 0); if (xx < ch.px || yy < ch.py || xx >= ch.px + ch.pw || yy >= ch.py + ch.ph) continue; size_t j = (size_t)yy * ATL + xx; if (!valid[j]) continue; float q = expf(-k * k / 5.f); w += q; for (int z = 0; z < 3; z++) sb[z] += tb[j * 3 + z] * q; for (int z = 0; z < SL; z++) sg[z] += tg[j * SL + z] * q; } if (w > 0) { for (int z = 0; z < 3; z++) nxtB[i * 3 + z] = sb[z] / w; for (int z = 0; z < SL; z++) nxtG[i * SL + z] = sg[z] / w; } }, "smooth"); }
    indB.swap(nxtB); indG.swap(nxtG); }
  // ---- dilate into invalid / padding texels
  vector<float> oB(NS * 3), oG(NS * SL); for (size_t i = 0; i < NS; i++) { for (int k = 0; k < 3; k++) oB[i * 3 + k] = dirB[i * 3 + k] + indB[i * 3 + k]; for (int k = 0; k < SL; k++) oG[i * SL + k] = dirG[i * SL + k] + indG[i * SL + k]; }
  for (int pass = 0; pass < 10; pass++) { vector<uint8_t> v2(valid.begin(), valid.begin() + NT); for (int y = 1; y < ATL - 1; y++) for (int x = 1; x < ATL - 1; x++) { size_t i = (size_t)y * ATL + x; if (valid[i]) continue; int c = texChart[i]; float w = 0, sb[3] = {0}, sg[8] = {0}, sd[3] = {0}, sw = 0; for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { size_t j = i + dy * ATL + dx; if (!valid[j]) continue; if (c >= 0 && texChart[j] >= 0 && texChart[j] != c) continue; w++; for (int k = 0; k < 3; k++) sb[k] += oB[j * 3 + k], sd[k] += D3[j * 3 + k]; for (int k = 0; k < SL; k++) sg[k] += oG[j * SL + k]; sw += wetA[j]; } if (w > 0) { for (int k = 0; k < 3; k++) oB[i * 3 + k] = sb[k] / w, D3[i * 3 + k] = sd[k] / w; for (int k = 0; k < SL; k++) oG[i * SL + k] = sg[k] / w; wetA[i] = sw / w; v2[i] = 1; } } memcpy(valid.data(), v2.data(), NT); }
  // ---- probes: L0/L1 per group
  struct PO { uint8_t zone, ok; float b0[3], b1[3]; int id[6]; float g0[6], g1[6][3]; }; int np = gx * gy * gz; vector<PO> po(np);
  par(np, [&](size_t i) { PO &o = po[i]; o.zone = pz[i]; o.ok = 0; for (int k = 0; k < 6; k++) o.id[k] = -1; int ix = i % gx, iz = (i / gx) % gz, iy = i / (gx * gz); V3 p(ox + ix * sp, gyv[iy], oz + iz * sp); if (pz[i] < 0) { o.zone = 255; return; } Rng r(i + 31337); vector<float> g0(nTot, 0), g1(nTot * 3, 0); float b0[3] = {0}, b1[3] = {0}; int back = 0; const int NP = 144;
    for (auto &l : L) { V3 dd; float e = directOne(l, p, V3(0, 1, 0), r, 6, dd, -1, true); if (e <= 0) continue; if (fixedG[l.group]) { V3 c = gcol[l.group] * (e * .5f); b0[0] += c.x; b0[1] += c.y; b0[2] += c.z; float q = lum(gcol[l.group]) * .5f; b1[0] += dd.x * q; b1[1] += dd.y * q; b1[2] += dd.z * q; } else { g0[l.group] += e * .5f; g1[l.group * 3] += dd.x * .5f; g1[l.group * 3 + 1] += dd.y * .5f; g1[l.group * 3 + 2] += dd.z * .5f; } }
    { float m = visible(p, moonDir, 400); for (int k = 0; k < 3; k++) b0[k] += (&moonCol.x)[k] * m * .5f; float q = lum(moonCol) * m * .5f; b1[0] += moonDir.x * q; b1[1] += moonDir.y * q; b1[2] += moonDir.z * q; }
    for (int q = 0; q < NP; q++) { float z = 1 - 2 * (q + .5f) / NP, ph = q * 2.399963f + r.f() * .3f, s = sqrtf(1 - z * z); V3 d(cosf(ph) * s, z, sinf(ph) * s); Hit h; float w = 1.f / NP; if (closest(p, d, 250, h, r)) { const Tri &t = T[h.tri]; if (h.back && !(M[t.mat].flags & 2)) { back++; continue; } if (t.zone < 0) continue; float bb[3] = {0}, gg[8] = {0}; V3 du; hitRad(h, p, d, t.zone, w, bb, gg, du, true); for (int k = 0; k < 3; k++) b0[k] += bb[k]; float lb = bb[0] * .3f + bb[1] * .55f + bb[2] * .15f; b1[0] += d.x * lb; b1[1] += d.y * lb; b1[2] += d.z * lb; for (int k = 0; k < SL; k++) if (gg[k] > 0) { int id = slots[t.zone * SL + k]; if (id < 0 || id >= nG) continue; g0[id] += gg[k]; g1[id * 3] += d.x * gg[k]; g1[id * 3 + 1] += d.y * gg[k]; g1[id * 3 + 2] += d.z * gg[k]; } } else { V3 c = sky(d) * w; b0[0] += c.x; b0[1] += c.y; b0[2] += c.z; float lb = lum(c); b1[0] += d.x * lb; b1[1] += d.y * lb; b1[2] += d.z * lb; } }
    o.ok = back < NP / 5; for (int k = 0; k < 3; k++) o.b0[k] = b0[k], o.b1[k] = b1[k]; vector<int> id(nG); for (int k = 0; k < nG; k++) id[k] = k; sort(id.begin(), id.end(), [&](int a, int b) { return g0[a] > g0[b]; }); for (int k = 0; k < 6; k++) { if (g0[id[k]] < 2e-4f) break; o.id[k] = id[k]; o.g0[k] = g0[id[k]]; for (int q = 0; q < 3; q++) o.g1[k][q] = g1[id[k] * 3 + q]; } }, "probes");
  // ---- encode
  const float SB = 1.5f, SG = 8.f; auto enc = [](float v, float s) { float q = sqrtf(max(0.f, v) / s); return (uint8_t)min(255.f, q * 255.f + .5f); }; string pre = argv[2]; auto plane = [&](const string &n, auto fn) { vector<uint8_t> o(NT); for (size_t i = 0; i < NT; i++) o[i] = fn(i); FILE *w = fopen((pre + n).c_str(), "wb"); fwrite(o.data(), 1, NT, w); fclose(w); };
  for (int k = 0; k < 3; k++) plane(string(".b") + char('0' + k), [&](size_t i) { return enc(oB[i * 3 + k], SB); }); for (int k = 0; k < SL; k++) plane(string(".g") + char('0' + k), [&](size_t i) { return enc(oG[i * SL + k], SG); }); for (int k = 0; k < 3; k++) plane(string(".d") + char('0' + k), [&](size_t i) { V3 d = norm(V3(D3[i * 3], D3[i * 3 + 1], D3[i * 3 + 2])); int c = texChart[i]; if (c < 0 && len(d) == 0) d = V3(0, 1, 0); return (uint8_t)(((&d.x)[k] * .5f + .5f) * 255 + .5f); }); plane(".wet", [&](size_t i) { return (uint8_t)(min(1.f, wetA[i]) * 255 + .5f); });
  { FILE *w = fopen((pre + ".vtx").c_str(), "wb"); for (int v = 0; v < nv; v++) { size_t i = NT + v; uint8_t o[16]; for (int k = 0; k < 3; k++) o[k] = enc(oB[i * 3 + k], SB); o[3] = (uint8_t)(min(1.f, wetA[i]) * 255); for (int k = 0; k < 8; k++) o[4 + k] = k < SL ? enc(oG[i * SL + k], SG) : 0; V3 d = norm(V3(D3[i * 3], D3[i * 3 + 1], D3[i * 3 + 2])); for (int k = 0; k < 3; k++) o[12 + k] = (uint8_t)(int8_t)lroundf((&d.x)[k] * 127); o[15] = 0; fwrite(o, 1, 16, w); } fclose(w); }
  { FILE *w = fopen((pre + ".probes").c_str(), "wb"); auto s8 = [](float v) { return (uint8_t)(int8_t)max(-127.f, min(127.f, roundf(v * 127))); }; for (auto &o : po) { uint8_t b[40] = {0}; b[0] = o.zone; b[1] = o.ok; for (int k = 0; k < 3; k++) b[2 + k] = enc(o.b0[k], SB); float l0 = o.b0[0] * .3f + o.b0[1] * .55f + o.b0[2] * .15f; for (int k = 0; k < 3; k++) b[5 + k] = s8(o.b1[k] / max(1e-6f, l0)); for (int q = 0; q < 6; q++) { uint8_t *e = b + 8 + q * 5; e[0] = o.id[q] < 0 ? 255 : o.id[q]; if (o.id[q] < 0) continue; e[1] = enc(o.g0[q], SG); for (int k = 0; k < 3; k++) e[2 + k] = s8(o.g1[q][k] / max(1e-6f, o.g0[q])); } fwrite(b, 1, 40, w); } fclose(w); }
  { FILE *w = fopen((pre + ".slots").c_str(), "wb"); for (int z = 0; z < nz; z++) { for (int s = 0; s < SL; s++) fprintf(w, "%d ", slots[z * SL + s]); fprintf(w, "\n"); } fclose(w); } puts("done"); return 0;
}
