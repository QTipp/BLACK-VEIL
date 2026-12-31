# Adding a mission

1. **Layout** `src/missions/mXX/layout.js`: doors, circuits, cameras, ladders and other positions shared by the level builder and the game.
2. **Level** `tools/level/mXX.mjs`: geometry with the kit in `tools/level/kit.mjs`, props from `props.mjs`. Mark zones, lamp groups, colliders and walkable areas as you build. `node tools/level/build.mjs mXX --quality draft` writes `assets/mXX/` with one light map per lamp group, so any circuit can be switched at run time.
3. **Rules** `src/missions/mXX/mission.js`: guards and routes, hiding places, items, stages, hints and dialogue. See `m01` for every feature in use.
4. **Campaign** `src/missions/campaign.js`: name, place and title backdrop.
5. **Check** `node test/sim/run.mjs`, then `node test/sim/ghost.mjs` to prove that an undetected route exists.

The simulation never imports rendering code, and quality settings never reach the simulation, so detection is the same on every device.
