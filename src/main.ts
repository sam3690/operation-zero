import {
    AppBase, AppOptions, Asset, AssetListLoader, CameraComponentSystem, CollisionComponentSystem,
    Color, ContainerHandler, Entity, FILLMODE_FILL_WINDOW, LightComponentSystem,
    RenderComponentSystem, RESOLUTION_AUTO, RigidBodyComponentSystem, ScriptComponentSystem,
    SHADOW_PCF5_32F, TextureHandler, TONEMAP_ACES2, Vec3, WasmModule, createGraphicsDevice
} from 'playcanvas';
import { ProceduralSky } from 'playcanvas/scripts/esm/sky/procedural-sky.mjs';

import { CombatSystem, CombatTarget } from './game/combat';
import { createEnvironment } from './game/environment';
import { createPlayerRig } from './game/player';
import { GameState } from './game/state';
import { DEFAULT_WEAPON, WeaponSystem } from './game/weapon';
import './game.css';
import './starter.css';

const LEVEL_URL = './level.glb';

WasmModule.setConfig('Ammo', {
    glueUrl: './ammo/ammo.wasm.js',
    wasmUrl: './ammo/ammo.wasm.wasm'
});
await new Promise<void>((resolve) => WasmModule.getInstance('Ammo', () => resolve()));

const canvas = document.getElementById('application-canvas') as HTMLCanvasElement;
canvas.tabIndex = 0;
const device = await createGraphicsDevice(canvas);
device.maxPixelRatio = Math.min(window.devicePixelRatio, 2);

const options = new AppOptions();
options.graphicsDevice = device;
options.componentSystems = [
    RenderComponentSystem, CameraComponentSystem, LightComponentSystem,
    ScriptComponentSystem, CollisionComponentSystem, RigidBodyComponentSystem
];
options.resourceHandlers = [TextureHandler, ContainerHandler];

const app = new AppBase(canvas);
app.init(options);
app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
app.setCanvasResolution(RESOLUTION_AUTO);

const resize = () => app.resizeCanvas();
window.addEventListener('resize', resize);
app.on('destroy', () => window.removeEventListener('resize', resize));

const level = new Asset('level', 'container', { url: LEVEL_URL });
await new Promise<void>((resolve) => new AssetListLoader([level], app.assets).load(() => resolve()));

const sun = new Entity('sun');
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

const environment = createEnvironment(level, app.root);
const player = new Entity('player');
player.addComponent('collision', { type: 'capsule', radius: 0.45, height: 1.8 });
player.addComponent('rigidbody', { type: 'dynamic', mass: 80, angularFactor: Vec3.ZERO });
player.setPosition(environment.spawn);
app.root.addChild(player);

const camera = new Entity('camera');
camera.addComponent('camera', { fov: 78, toneMapping: TONEMAP_ACES2 });
camera.setLocalPosition(0, 0.65, 0);
player.addChild(camera);
const playerRig = createPlayerRig(player, camera);

const gameState = new GameState();
const weapon = new WeaponSystem(DEFAULT_WEAPON);
const combat = new CombatSystem();
const trainingTarget = new CombatTarget('training-target');
void combat;
void trainingTarget;

const hud = {
    phase: document.getElementById('phase')!,
    mission: document.getElementById('mission')!,
    ammo: document.getElementById('ammo')!,
    weapon: document.getElementById('weapon')!,
    card: document.getElementById('card')!,
    title: document.getElementById('card-title')!,
    hint: document.getElementById('card-hint')!,
    reload: document.getElementById('reload-hint')!
};

const renderState = (phase: string, title: string, hint: string) => {
    hud.phase.textContent = phase.toUpperCase();
    hud.card.hidden = phase === 'playing';
    hud.title.textContent = title;
    hud.hint.textContent = hint;
};
const unsubscribeState = gameState.subscribe(({ phase, mission }) => {
    hud.mission.textContent = mission;
    const messages = {
        booting: ['INITIALISING', 'Loading BLACKSITE', 'Preparing the environment...'],
        ready: ['READY', 'OPERATION ZERO', 'Click to capture mouse and deploy. WASD / arrows move · Shift sprint · Space jump'],
        playing: ['LIVE', 'BLACKSITE', 'WASD / arrows move · Shift sprint · Space jump · R reload · Esc pause'],
        paused: ['PAUSED', 'Deployment paused', 'Click the game area to recapture the mouse and resume.'],
        blocked: ['INPUT BLOCKED', 'Mouse capture unavailable', 'Your browser did not grant mouse capture. Click the game area to retry.']
    } as const;
    const message = messages[phase];
    renderState(message[0], message[1], message[2]);
});
const unsubscribeWeapon = weapon.subscribe(({ name, magazine, reserve, reloading }) => {
    hud.weapon.textContent = name;
    hud.ammo.textContent = reloading ? 'RELOADING' : `${String(magazine).padStart(2, '0')} / ${String(reserve).padStart(3, '0')}`;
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
    weapon.fire();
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

// Use browser keyboard events for movement. This deliberately avoids depending
// on an AppBase keyboard device or the controller's private keyboard source.
const pressedKeys = new Set<string>();
let jumpRequested = false;

const movementKeys = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'ShiftLeft', 'ShiftRight', 'Space'
]);

const onKeyDown = (event: KeyboardEvent) => {
    if (gameState.current !== 'playing') return;

    if (movementKeys.has(event.code)) {
        event.preventDefault();
        if (event.code === 'Space' && !event.repeat) jumpRequested = true;
        pressedKeys.add(event.code);
    }
    if (event.code === 'KeyR' && !event.repeat) weapon.reload();
    if (event.code === 'Escape') gameState.transition('paused');
};

const onKeyUp = (event: KeyboardEvent) => {
    pressedKeys.delete(event.code);
};

const clearPressedKeys = () => {
    pressedKeys.clear();
    jumpRequested = false;
};

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
window.addEventListener('blur', clearPressedKeys);

// Camera look remains with FirstPersonController. Movement is applied directly
// to the dynamic player rigidbody using the camera's horizontal facing direction.
const forward = new Vec3();
const right = new Vec3();
const movement = new Vec3();
const playerVelocity = new Vec3();
const groundFrom = new Vec3();
const groundTo = new Vec3();

app.on('update', () => {
    weapon.update();

    if (gameState.current !== 'playing' || !player.rigidbody) return;

    const horizontal =
        Number(pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) -
        Number(pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft'));
    const vertical =
        Number(pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) -
        Number(pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown'));

    forward.copy(camera.forward);
    forward.y = 0;
    if (forward.lengthSq() > 0) forward.normalize();

    right.copy(camera.right);
    right.y = 0;
    if (right.lengthSq() > 0) right.normalize();

    movement.set(0, 0, 0);
    movement.add(right.clone().mulScalar(horizontal));
    movement.add(forward.clone().mulScalar(vertical));
    if (movement.lengthSq() > 1) movement.normalize();

    const sprinting = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
    const speed = sprinting ? 9 : 5.5;

    playerVelocity.copy(player.rigidbody.linearVelocity);
    playerVelocity.x = movement.x * speed;
    playerVelocity.z = movement.z * speed;
    player.rigidbody.linearVelocity = playerVelocity;

    if (jumpRequested) {
        const position = player.getPosition();
        groundFrom.copy(position);
        groundTo.copy(position);
        groundTo.y -= 1.15;
        const grounded = !!app.systems.rigidbody.raycastFirst(groundFrom, groundTo);
        if (grounded) player.rigidbody.applyImpulse(0, 650, 0);
        jumpRequested = false;
    }
});

app.on('destroy', () => {
    unsubscribeState();
    unsubscribeWeapon();
    playerRig.destroy();
    environment.root.destroy();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', clearPressedKeys);
});

app.start();
gameState.transition('ready');
