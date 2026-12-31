# BLACK VEIL

An original third-person stealth game for landscape phones, running in the browser. This is the first vertical slice: title, menu, opening cinematic and **Mission 01, Dead Signal** (Prague, 2032).

Everything is real-time 3D in a custom WebGL 2 engine. No game engine, no libraries, no sampled audio.

## Play it

Any static web server will do. The game loads its files over HTTP, so opening `index.html` from disk does not work.

```sh
git clone https://github.com/QTipp/BLACK-VEIL.git
cd BLACK-VEIL
python3 -m http.server 8080      # or: npx serve
# then open http://localhost:8080
```

To play on a phone, open the computer's address on the same Wi-Fi (`http://192.168.x.x:8080`), or turn on **GitHub Pages** for this repository (Settings, Pages, deploy from branch) and open the Pages address. On iPhone, *Share, Add to Home Screen* removes the browser bars.

A smaller bundled copy can be made with `node tools/build.mjs` (needs [esbuild](https://esbuild.github.io)). It writes `dist/`, ready for any static host.

Needs WebGL 2: Safari 15 or later, or a current Chrome, Edge or Firefox.

## Controls

| | Touch | Keyboard and mouse | Gamepad |
|---|---|---|---|
| Move (speed follows the stick) | left thumb, anywhere on the left | WASD, Shift to run, Alt to creep | left stick |
| Look | right thumb, anywhere on the right | mouse | right stick |
| Crouch / stand | crouch button | C | B |
| Interact | tap the button on the right | E | A |
| Look under a door, carry a body | hold the same button | hold E | hold A |
| Ease a door open | drag sideways on the button | | |
| Night vision | tap the visor button | V | Y |
| Equipment wheel | hold the visor button, drag, release | hold Q | LB |
| Aim | aim button | right click | LT |
| Fire / throw | large button (you can keep aiming with the same thumb) | left click | RT |
| Reload, change shoulder | small buttons while aiming | R, X | X, right stick click |
| Take cover | push into a wall or crate while moving | same | same |
| Pause | top right | Esc | Menu |

The moon at the bottom shows light (amber arc) and noise (white arc). More detail: [docs/CONTROLS.md](docs/CONTROLS.md).

## What is in the slice

- Title on a rainy rooftop above Prague; the camera swings round Ward into the menu without a cut.
- Menu, mission select, intelligence, settings, three difficulties, saves and checkpoints in local storage.
- Opening cinematic, briefing, Mission 01 with four objectives, two documents, six patrolling guards, four cameras, eleven doors, six hiding places, results with five ranks and six challenges, failure and retry.
- Light and sound stealth: lamps can be shot out or switched off, guards notice, investigate, search, relight rooms, find bodies, call for help and raise alarms.
- Several ways through: the front lamp and lobby, the western ladder and roof, the alley and loading bay, the server door with a keycard or the maintenance passage without one.

## Status

A test build. See [docs/TEST-REPORT.md](docs/TEST-REPORT.md) for what has been checked and, just as important, what has not: **it has not been run on a physical iPhone yet**, and frame rates on real phones are unmeasured.

## Layout of the code

| Folder | What it holds |
|---|---|
| `src/sim` | the stealth simulation. No rendering; runs headless in Node |
| `src/missions` | mission data and rules. `m01` is Dead Signal; `campaign.js` lists the rest |
| `src/engine` | WebGL 2 renderer: baked light per lamp group, probes, wet reflections, shadows, post |
| `src/anim` | procedural animation and inverse kinematics |
| `src/game` | application flow, camera, input, HUD logic, the scenes around the missions |
| `src/ui` | screens, stylesheet, icons |
| `src/audio` | synthesised effects, ambience and adaptive score |
| `tools` | level builder and light baker, character sculptor, textures, skyline, fonts, stills, bundler |
| `test` | headless simulation checks, route search, browser checks |

How to add a mission: [docs/MISSIONS.md](docs/MISSIONS.md). Where every asset came from: [docs/CREDITS.md](docs/CREDITS.md).
