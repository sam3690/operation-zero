import {
    AnimComponentSystem, AppBase, AppOptions, Asset, AssetListLoader, CameraComponentSystem, CollisionComponentSystem,
    Color, ContainerHandler, Entity, FILLMODE_FILL_WINDOW, LightComponentSystem,
    RenderComponentSystem, RESOLUTION_AUTO, RigidBodyComponentSystem, ScriptComponentSystem,
    SHADOW_PCF5_32F, TextureHandler, TONEMAP_ACES2, Vec3, WasmModule, createGraphicsDevice
} from 'playcanvas';
import { ProceduralSky } from 'playcanvas/scripts/esm/sky/procedural-sky.mjs';

import { WeaponAudio } from './game/audio';
import { BulletImpacts } from './game/bullet-impacts';
import { CombatSystem } from './game/combat';
import { createEnvironment } from './game/environment';
import { MuzzleEffects } from './game/muzzle-effects';
import { ShellCasings } from './game/shell-casings';
import { createPlayerRig } from './game/player';
import { GameState } from './game/state';
import { DEFAULT_WEAPON, WeaponSystem } from './game/weapon';
import { WeaponViewModel } from './game/weapon-viewmodel';
import './game.css';
import './starter.css';

const PLAYER_CAPSULE_HEIGHT = 1.8;

WasmModule.setConfig('Ammo', {
    glueUrl: './ammo/ammo.wasm.js',
    wasmUrl: './ammo/ammo.wasm.wasm'
});
await new Promise<void>((resolve) => WasmModule.getInstance('Ammo', () => resolve()));

// The K74A GLB uses KHR_draco_mesh_compression. Use the decoder build
// matching the PlayCanvas 2.25 engine line before loading any GLB containers.
WasmModule.setConfig('DracoDecoderModule', {
    glueUrl: 'https://developer.playcanvas.com/assets/modules/draco/draco.wasm.js',
    wasmUrl: 'https://developer.playcanvas.com/assets/modules/draco/draco.wasm.wasm',
    fallbackUrl: 'https://developer.playcanvas.com/assets/modules/draco/draco.js'
});
await new Promise<void>((resolve) => WasmModule.getInstance('DracoDecoderModule', () => resolve()));

const canvas = document.getElementById('application-canvas') as HTMLCanvasElement;
canvas.tabIndex = 0;
const device = await createGraphicsDevice(canvas);
device.maxPixelRatio = Math.min(window.devicePixelRatio, 2);

const options = new AppOptions();
options.graphicsDevice = device;
options.componentSystems = [
    RenderComponentSystem, CameraComponentSystem, LightComponentSystem,
    ScriptComponentSystem, CollisionComponentSystem, RigidBodyComponentSystem, AnimComponentSystem
];
options.resourceHandlers = [TextureHandler, ContainerHandler];

const app = new AppBase(canvas);
app.init(options);
const rigidbodySystem = app.systems.rigidbody;
if (!rigidbodySystem) throw new Error('Rigid body component system is required.');
// Build Ammo's physics world before collision components try to create their shapes.
rigidbodySystem.onLibraryLoaded();
app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
app.setCanvasResolution(RESOLUTION_AUTO);

const resize = () => app.resizeCanvas();
window.addEventListener('resize', resize);
app.on('destroy', () => window.removeEventListener('resize', resize));

const weaponAsset = new Asset('K74A Rifle', 'container', { url: './assets/K74A_Rifle.glb' });
await new Promise<void>((resolve) => new AssetListLoader([weaponAsset], app.assets).load(() => resolve()));
if (!weaponAsset.resource) {
    throw new Error('K74A rifle failed to load. Place K74A_Rifle.glb in public/assets/.');
}

// The procedural sky is a background, not ambient illumination. Give the
// greybox a real ambient contribution so unlit-facing surfaces remain readable.
app.scene.ambientLight = new Color().fromString('#78828d');

const sun = new Entity('sun');
sun.setEulerAngles(48, 32, 0);
sun.addComponent('light', {
    type: 'directional', intensity: 1.15, castShadows: true, shadowDistance: 45,
    numCascades: 4, shadowResolution: 2048, shadowType: SHADOW_PCF5_32F,
    shadowBias: 0.2, normalOffsetBias: 0.05
});
app.root.addChild(sun);

const sky = new Entity('sky');
sky.addComponent('script');
sky.script!.create(ProceduralSky, {
    properties: { luminance: 0.22, azimuth: 150, elevation: 28, sunLight: sun }
});
app.root.addChild(sky);

const fill = new Entity('fill');
fill.addComponent('light', {
    type: 'directional', intensity: 0.35, color: new Color().fromString('#9aadc4')
});
fill.setEulerAngles(60, -30, 0);
app.root.addChild(fill);

const environment = createEnvironment(app.root);
const player = new Entity('player');
player.addComponent('collision', { type: 'capsule', radius: 0.45, height: PLAYER_CAPSULE_HEIGHT });
player.addComponent('rigidbody', { type: 'dynamic', mass: 80, angularFactor: Vec3.ZERO });
player.setPosition(environment.spawn.clone().add(new Vec3(0, PLAYER_CAPSULE_HEIGHT / 2, 0)));
app.root.addChild(player);

const camera = new Entity('camera');
camera.addComponent('camera', { fov: 78, toneMapping: TONEMAP_ACES2 });
const cameraPivot = new Entity('camera-recoil-pivot');
cameraPivot.setLocalPosition(0, 0.65, 0);
player.addChild(cameraPivot);
camera.setLocalPosition(0, 0, 0);
cameraPivot.addChild(camera);
const playerRig = createPlayerRig(player, camera);
const weaponAudio = new WeaponAudio();
const bulletImpacts = new BulletImpacts(app.root);
const weaponViewModel = new WeaponViewModel(camera, weaponAsset);
const muzzleEffects = new MuzzleEffects(camera, app.root);
// Temporary brass casing fallback: restore one independent casing per shot
// while the original GLB's ejected-casing mesh is being identified. 
const shellCasings = new ShellCasings(app.root);
let recoilPitch = 0;
let recoilYaw = 0;
let recoilDirection = 1;

const gameState = new GameState();
const weapon = new WeaponSystem(DEFAULT_WEAPON);
const combat = new CombatSystem();


const hud = {
    phase: document.getElementById('phase')!,
    mission: document.getElementById('mission')!,
    ammo: document.getElementById('ammo')!,
    weapon: document.getElementById('weapon')!,
    card: document.getElementById('card')!,
    title: document.getElementById('card-title')!,
    hint: document.getElementById('card-hint')!,
    reload: document.getElementById('reload-hint')!,
    hit: document.getElementById('hit-feedback')!
};

const renderState = (phase: string, title: string, hint: string) => {
    hud.phase.textContent = phase.toUpperCase();
    hud.card.hidden = phase === 'LIVE';
    hud.title.textContent = title;
    hud.hint.textContent = hint;
};
const unsubscribeState = gameState.subscribe(({ phase, mission }) => {
    hud.mission.textContent = mission;
    const messages = {
        booting: ['INITIALISING', 'Loading BLACKSITE', 'Preparing the environment...'],
        ready: ['READY', 'OPERATION ZERO', 'Click to capture mouse and deploy. WASD / arrows move · Shift sprint · Space jump'],
        playing: ['LIVE', 'BLACKSITE', 'WASD / arrows move · Shift sprint · Space jump · R reload · V inspect · Esc pause'],
        paused: ['PAUSED', 'Deployment paused', 'Click the game area to recapture the mouse and resume.'],
        blocked: ['INPUT BLOCKED', 'Mouse capture unavailable', 'Your browser did not grant mouse capture. Click the game area to retry.']
    } as const;
    const message = messages[phase];
    renderState(message[0], message[1], message[2]);
});
const unsubscribeWeapon = weapon.subscribe(({ name, magazine, reserve, reloading }) => {
    hud.weapon.textContent = name;
    hud.ammo.textContent = reloading && magazine === 0 ? 'RELOADING' : `${String(magazine).padStart(2, '0')} / ${String(reserve).padStart(3, '0')}`;
});

let wasLocked = false;
const requestMouseCapture = () => {
    try {
        canvas.focus({ preventScroll: true });
        void canvas.requestPointerLock().catch(() => {
            if (gameState.current !== 'blocked') gameState.transition('blocked');
        });
    } catch {
        if (gameState.current !== 'blocked') gameState.transition('blocked');
    }
};

const start = (event: PointerEvent) => {
    if (gameState.current !== 'ready' && gameState.current !== 'paused' && gameState.current !== 'blocked') return;
    if (event.pointerType === 'touch') {
        gameState.transition('playing');
        return;
    }
    requestMouseCapture();
};

canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (gameState.current !== 'playing') {
        start(event);
        return;
    }
    if (!weapon.fire()) return;

    weaponAudio.playShot();
    weaponViewModel.fire();
    muzzleEffects.fire();
    shellCasings.eject(camera);
    // Apply recoil to a parent pivot so the first-person controller can keep
    // owning the camera's normal pitch without fighting the weapon kick.
    recoilPitch = Math.min(recoilPitch + 1.15, 5.5);
    recoilYaw = Math.max(-1.2, Math.min(1.2, recoilYaw + 0.28 * recoilDirection));
    recoilDirection *= -1;

    const rayStart = camera.getPosition().clone();
    const end = rayStart.clone().add(camera.forward.clone().mulScalar(80));
    // The five diamond collectibles are separate orb-* entities in the
    // starter GLB. Their own tagged colliders are the only accepted hit targets.
    const hits = rigidbodySystem.raycastAll(rayStart, end, { sort: true });
    const hit = hits.find((candidate) => candidate.entity !== player);
    if (hit) {
        bulletImpacts.emit(hit.point, hit.normal);
        const target = environment.targets.find((candidate) => candidate.entity === hit.entity);
        if (target && target.health.alive) {
            const result = combat.applyHit(target.health, 34);
            weaponAudio.playHit();
            hud.hit.classList.add('visible');
            window.setTimeout(() => hud.hit.classList.remove('visible'), 110);

            if (result.eliminated) {
                target.entity.enabled = false;
                target.respawnAt = performance.now() + 4000;
            }
        }
    }
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
        wasLocked = true;
        if (gameState.current === 'ready' || gameState.current === 'paused' || gameState.current === 'blocked') {
            gameState.transition('playing');
        }
        return;
    }
    if (wasLocked && gameState.current === 'playing') gameState.transition('paused');
    wasLocked = false;
});

document.addEventListener('pointerlockerror', () => {
    if (gameState.current === 'ready' || gameState.current === 'playing' || gameState.current === 'paused') {
        gameState.transition('blocked');
    }
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameState.current === 'playing') gameState.transition('paused');
});

const onKeyDown = (event: KeyboardEvent) => {
    if (gameState.current !== 'playing') return;

    if (event.code === 'Space') event.preventDefault();
    if (event.code === 'KeyV' && !event.repeat) weaponViewModel.inspect();
    if (event.code === 'KeyR' && !event.repeat) {
        const emptyMagazine = weapon.snapshot().magazine === 0;
        const reloadDurationMs = weaponViewModel.reloadDurationMs(emptyMagazine);
        if (weapon.reload(reloadDurationMs, 2220)) {
            weaponAudio.playReload();
            weaponViewModel.reload(emptyMagazine);
        }
    }
    if (event.code === 'Escape') gameState.transition('paused');
};

window.addEventListener('keydown', onKeyDown);
app.on('update', (dt) => {
    const now = performance.now();
    bulletImpacts.update(dt);
    muzzleEffects.update(dt);
    shellCasings.update(dt);
    weaponViewModel.update(dt);
    weapon.update();
    environment.update(now);
    // Smoothly return the recoil pivot to neutral rather than snapping the view back.
    const recovery = Math.exp(-13 * app.stats.frame.ms / 1000);
    recoilPitch *= recovery;
    recoilYaw *= recovery;
    cameraPivot.setLocalEulerAngles(recoilPitch, recoilYaw, 0);
});

app.on('destroy', () => {
    unsubscribeState();
    unsubscribeWeapon();
    playerRig.destroy();
    weaponAudio.destroy();
    weaponViewModel.destroy();
    muzzleEffects.destroy();
    shellCasings.destroy();
    bulletImpacts.destroy();
    environment.root.destroy();
    window.removeEventListener('keydown', onKeyDown);
});

app.start();
gameState.transition('ready');
