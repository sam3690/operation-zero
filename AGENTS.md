# AGENTS.md

A PlayCanvas Engine app in TypeScript, built with Vite. The scene is built in code with the `playcanvas` package's API. `README.md` describes the starter this project began from and how to control it.

## Commands

- `npm install` installs dependencies.
- `npm run dev` starts the dev server, usually at <http://localhost:5173>, with hot reload and the PlayCanvas Inspector.
- `npm run typecheck` checks types.
- `npm run lint` runs ESLint, and `npm run lint:fix` fixes what it can.
- `npm run fmt` checks formatting, and `npm run fmt:fix` applies Prettier.
- `npm run build` builds the production site into `dist/`, and `npm run start` serves it.
- `npm run dev` and `npm run start` open the page in the default browser.

## Layout

- `index.html` is the page, with the `<canvas id="application-canvas">` the app draws into.
- `src/main.ts` is the entry point. It creates the graphics device and the app, then the scene.
- `src/starter.css` styles the page and the starter's panels.
- `src/inspector.ts` loads the Inspector. `vite.config.ts` adds it in the dev server only, so production builds leave it out.
- `public/` holds files copied into the build as they are, such as models and textures.

## Conventions

- The app is an `AppBase` given only the component systems and resource handlers it uses, which keeps the bundle small. To use another component or asset type, add its system to `componentSystems`, such as `SoundComponentSystem` for `addComponent('sound')`, or its handler to `resourceHandlers`, such as `AudioHandler` for audio assets. Without its system, `addComponent()` returns `null`, and the default build logs no error.
- Builds use relative URLs (`base: './'` in `vite.config.ts`), so they run from any folder. Load files in `public/` with relative paths such as `./model.glb`, not `/model.glb`.
- The engine ships ready-made scripts, such as camera controls and character controllers, under `playcanvas/scripts/esm/`. Use one before writing the same behavior yourself.
- `node_modules/playcanvas/build/playcanvas.d.ts` documents the installed engine's API.
- For guides, start from the [Engine guides index](https://developer.playcanvas.com/user-manual/engine/llms.txt), which links a Markdown version of every page.
- TypeScript is strict, and unused locals and parameters are errors.

## First-person game

This project is a first-person game. `src/game.ts` holds the whole game as one engine script.

- The game reads `public/level.glb` by node name: a mesh called `level` to draw, a mesh called `collision` to stand on, nodes called `orb-…` and a node called `spawn`. A replacement level needs the same names. Without a `collision` mesh the game uses `level` for both.
- The `collision` mesh is never drawn. It is simpler than `level`: stairs are ramps in it, since the player's capsule can't climb steps, and unseen walls above the yard's own keep the player in. The game has no handling for a player who leaves the level.
- The level's tints are vertex colours, and its base colour texture is a baked ambient occlusion map, so the shading falls on sunlit surfaces as well as shaded ones. Changing the level's shape means baking the map again, or the shading no longer matches.
- The game is paused by setting `app.timeScale` to 0, which stops physics and every script's `dt`. Anything that should keep moving while paused has to use real time.
- The engine's first-person controller only reads the keyboard and mouse while the canvas holds the pointer lock. A browser that refuses the lock, such as an embedded preview pane or one driven by automation, can't steer with them, so the game holds the run there and shows its `blocked` card. To play a run in a test there, start it with a `pointerdown` on the canvas whose `pointerType` is `'touch'`, which needs no lock, and move the player by setting the velocity of its rigid body. A synthetic touch event can't steer either, and the controller logs a pointer-capture error for one.
- The game pauses only when a lock it held is lost, and shows the `blocked` card on `pointerlockerror`. Don't pause on every `pointerlockchange`: a browser that refuses the lock can fire one too.
- The game recreates the controller in `reset()`, so tune `jumpForce` and `speedGround` there.

## Checking your work

- Run `npm run typecheck`, `npm run lint` and `npm run build` before you finish. All three must pass.
- To see the result, run `npm run dev` and open the page in a browser. The console should show `Powered by PlayCanvas` and no errors. Press the backquote key for the Inspector, which shows the hierarchy, assets, materials, textures, frame graph and physics. <kbd>F9</kbd> pauses and <kbd>F10</kbd> steps a frame.

## Agent skills

`.claude/skills/` and `.agents/skills/` hold PlayCanvas skills for coding agents. Use them rather than working from memory: `build-app` when restructuring the app, `find-examples` for a feature the project doesn't use yet, `reuse-scripts` before writing a behavior, `inspect-glb` before placing a model, `inspect-runtime` to read state from the running app, and `verify-pixels` to prove a refactor leaves the image unchanged.
