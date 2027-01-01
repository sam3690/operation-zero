# OPERATION ZERO

A browser-based tactical first-person shooter prototype built with PlayCanvas Engine, TypeScript and Vite.

## Current foundation

The project is developed in small, testable milestones:

- `src/game/state.ts`: explicit game phase transitions and state subscriptions.
- `src/game/environment.ts`: GLB instantiation, static collision and spawn-point discovery.
- `src/game/player.ts`: player rig and first-person controller lifecycle.
- `src/game/weapon.ts`: magazine, reserve ammunition, fire cadence and reload timing.
- `src/game/combat.ts`: damageable targets and hit-to-damage handling.
- `src/game/training-range.ts`: temporary procedural shooting lane and target dummies.
- `src/game/audio.ts`: original synthesized prototype gunshot and hit sounds.
- `src/main.ts`: application bootstrap, scene composition, firing and HUD wiring.

## Current prototype scope

- The starter GLB remains a temporary blockout, not the finished BLACKSITE map.
- The player controller supports desktop movement, mouse look, sprint and jump.
- The temporary range contains three damageable target plates. Rifle fire uses physics raycasts, so intervening collision geometry blocks shots.
- Targets take damage, flash on hit and respawn after elimination.
- The rifle has magazine/reserve ammunition, fire cadence, reload timing, a short muzzle-light flash and locally synthesized shot/hit audio.
- Multiplayer, touch controls, full weapon model/animation, recoil, detailed impact decals and the final BLACKSITE environment are not implemented yet.

## Requirements

Node.js 22.23.2 or later.

## Run locally

```bash
npm install
npm run dev
```

Quality checks:

```bash
npm run typecheck
npm run lint
npm run fmt
npm run build
```

Use an ordinary browser tab for pointer lock. Click the game viewport to deploy; WASD/arrows move, mouse looks, Shift sprints, Space jumps, left click fires and R reloads.
