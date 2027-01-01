# OPERATION ZERO

A browser-based tactical first-person shooter prototype built with PlayCanvas Engine, TypeScript and Vite.

## Current foundation

The project is being developed in small, testable milestones. This branch replaces the Orb Run gameplay layer with an OPERATION ZERO foundation and separates core responsibilities:

- `src/game/state.ts`: explicit game phase transitions and state subscriptions.
- `src/game/environment.ts`: GLB instantiation, static collision and spawn-point discovery.
- `src/game/player.ts`: player rig and first-person controller lifecycle.
- `src/game/weapon.ts`: magazine, reserve ammunition, fire cadence and reload timing.
- `src/game/combat.ts`: engine-independent damageable targets and hit-to-damage handling.
- `src/main.ts`: application bootstrap, scene composition and DOM HUD wiring.

## Current prototype status

- Existing starter GLB is retained as a temporary blockout, not represented as the finished BLACKSITE map.
- Desktop first-person movement, mouse look, pause/resume and reload/ammunition state are wired.
- Weapon firing currently consumes ammunition only. Hitscan raycasting, target placement, weapon visuals, recoil, audio and damage feedback are the next combat milestone.
- Touch controls and multiplayer are not yet implemented.

## Requirements

Node.js 22.23.2 or later.

## Run locally

```bash
npm install
npm run dev
```

Run quality checks:

```bash
npm run typecheck
npm run lint
npm run fmt
npm run build
```

Use an ordinary browser tab for pointer lock. Click the game viewport to deploy; WASD moves, mouse looks, Shift sprints, Space jumps and R reloads.
