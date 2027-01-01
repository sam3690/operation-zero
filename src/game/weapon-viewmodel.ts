import type { Asset, ContainerResource, Entity, Vec3 } from 'playcanvas';

/**
 * First-person K74A viewmodel. The rifle keeps its authored body animations;
 * magazine removal and replacement are staged independently in camera space.
 */
export class WeaponViewModel {
    private readonly root: Entity;
    private readonly layer: NonNullable<NonNullable<Entity['anim']>['baseLayer']>;
    private readonly magazines: [MagazineProp, MagazineProp];
    private readonly baseWeaponPosition: Vec3;
    private activeMagazine = 0;
    private pendingMagazine = 1;
    private actionRemaining = 0;
    private currentAction: string | null = null;
    private magazineSwapElapsed = -1;
    private readonly clips = new Map<string, number>();

    constructor(camera: Entity, asset: Asset) {
        const container = asset.resource as ContainerResource | null;
        if (!container) {
            throw new Error('K74A rifle container did not load. Check public/assets/K74A_Rifle.glb.');
        }

        this.root = container.instantiateRenderEntity();
        this.root.name = 'K74A first-person weapon';
        this.setWeaponTransform(this.root);
        this.baseWeaponPosition = this.root.getLocalPosition().clone();
        camera.addChild(this.root);

        this.root.addComponent('anim', { activate: true });
        const animation = this.root.anim;
        if (!animation) {
            throw new Error('PlayCanvas AnimComponentSystem is required for the K74A weapon.');
        }

        const loopingClips = new Set(['Idle', 'Aim_Idle', 'Walk', 'Run']);
        for (const clipAsset of container.animations) {
            const track = clipAsset.resource;
            if (!track) continue;
            this.clips.set(track.name, track.duration);
            animation.assignAnimation(track.name, track, undefined, 1, loopingClips.has(track.name));
        }

        const baseLayer = animation.baseLayer;
        if (!baseLayer) {
            throw new Error('PlayCanvas did not create the K74A animation base layer.');
        }

        const requiredClips = ['Idle', 'Fire_Single', 'Reload', 'Reload_Empty', 'Inspect'];
        const missing = requiredClips.filter((name) => !this.clips.has(name));
        if (missing.length > 0) {
            throw new Error(`K74A rifle is missing required animation clips: ${missing.join(', ')}`);
        }
        this.layer = baseLayer;

        this.magazines = [
            this.createMagazineProp(container, camera, 'K74A magazine A'),
            this.createMagazineProp(container, camera, 'K74A magazine B')
        ];
        this.setMagazineVisible(this.magazines[0], true);
        this.setMagazineLoaded(this.magazines[0], true);
        this.setMagazineVisible(this.magazines[1], false);
        this.setMagazineLoaded(this.magazines[1], true);
        this.setMagazineMeshesVisible(this.root, false);
        this.layer.play('Idle');
    }

    fire(): void {
        this.playOneShot('Fire_Single');
    }

    reload(empty: boolean): void {
        this.playOneShot(empty ? 'Reload_Empty' : 'Reload');
        this.beginMagazineSwap();
    }

    reloadDurationMs(empty: boolean): number {
        const duration = this.clips.get(empty ? 'Reload_Empty' : 'Reload');
        if (duration === undefined) throw new Error('K74A reload animation was not loaded.');
        return duration * 1000;
    }

    inspect(): boolean {
        if (this.currentAction?.startsWith('Reload') || this.currentAction === 'Inspect') return false;
        this.playOneShot('Inspect');
        return true;
    }

    update(dt: number): void {
        if (this.magazineSwapElapsed >= 0) this.updateMagazineSwap(dt);

        if (!this.currentAction) return;
        this.actionRemaining -= dt;
        if (this.actionRemaining <= 0) {
            this.currentAction = null;
            this.layer.transition('Idle', 0.12);
        }
    }

    destroy(): void {
        this.root.destroy();
        this.magazines[0].root.destroy();
        this.magazines[1].root.destroy();
    }

    private createMagazineProp(container: ContainerResource, camera: Entity, name: string): MagazineProp {
        const root = container.instantiateRenderEntity();
        root.name = name;
        this.setWeaponTransform(root);
        camera.addChild(root);

        const magazineBone = this.findEntity(root, (entity) => entity.name === 'Magazine');
        if (!magazineBone) throw new Error('K74A GLB is missing the Magazine skeleton joint.');

        let meshCount = 0;
        this.walk(root, (entity) => {
            const isMagazineMesh = entity.name.startsWith('Magazine ·');
            // Critical: each prop is a full GLB instance. Disable every
            // non-magazine mesh so these props cannot render duplicate rifles.
            if (entity.render) {
                entity.render.enabled = isMagazineMesh;
                if (isMagazineMesh) meshCount++;
            }
            if (entity.model) {
                entity.model.enabled = isMagazineMesh;
                if (isMagazineMesh) meshCount++;
            }
        });
        if (meshCount === 0) throw new Error('K74A GLB magazine mesh nodes were not found.');

        return {
            root,
            baseRootPosition: root.getLocalPosition().clone(),
            visible: false,
            loaded: true
        };
    }

    private beginMagazineSwap(): void {
        const oldMagazine = this.magazines[this.activeMagazine];
        this.pendingMagazine = 1 - this.activeMagazine;
        const newMagazine = this.magazines[this.pendingMagazine];

        // The removed magazine is visibly empty; the spare remains loaded.
        this.setMagazineLoaded(oldMagazine, false);
        this.setMagazineVisible(oldMagazine, true);
        this.setMagazineVisible(newMagazine, false);
        this.setMagazineLoaded(newMagazine, true);
        oldMagazine.root.setLocalPosition(oldMagazine.baseRootPosition);
        newMagazine.root.setLocalPosition(newMagazine.baseRootPosition);
        this.magazineSwapElapsed = 0;
    }

    private updateMagazineSwap(dt: number): void {
        this.magazineSwapElapsed += dt;
        const oldMagazine = this.magazines[this.activeMagazine];
        const newMagazine = this.magazines[this.pendingMagazine];
        const t = this.magazineSwapElapsed;

        // A sharp, short rightward rifle whip exposes the magwell. The
        // weapon translates with the twist, then quickly settles back.
        const whip = easeOut(clamp(t / 0.075));
        const settle = easeInOut(clamp((t - 0.075) / 0.30));
        const impulse = whip * (1 - settle);
        this.root.setLocalEulerAngles(0, 90, 0 + 52 * impulse);
        this.root.setLocalPosition(
            this.baseWeaponPosition.x + 0.20 * impulse,
            this.baseWeaponPosition.y - 0.035 * impulse,
            this.baseWeaponPosition.z
        );

        // The empty magazine detaches from the magwell and is hurled
        // clearly across the RIGHT side of the screen, with only a small
        // downward drop so the motion reads as a throw rather than a fall.
        // It remains a separate camera-space object throughout the flight.
        const extraction = easeOut(clamp(t / 0.08));
        const flight = easeOut(clamp((t - 0.035) / 0.38));
        const flightTime = Math.max(0, t - 0.035);
        oldMagazine.root.setLocalPosition(
            oldMagazine.baseRootPosition.x + 1.72 * flight,
            oldMagazine.baseRootPosition.y - 0.10 * extraction - 0.20 * flight - 0.30 * flightTime * flightTime,
            oldMagazine.baseRootPosition.z + 0.08 + 0.28 * flight
        );
        oldMagazine.root.setLocalEulerAngles(
            18 + 260 * flight,
            90 - 110 * flight,
            -12 + 190 * flight
        );

        // Let the magazine travel well clear of the weapon before hiding it.
        if (t >= 0.92 && oldMagazine.visible) {
            this.setMagazineVisible(oldMagazine, false);
        }

        // Draw the loaded spare after the ejection, from low/right, and
        // rotate it into the magwell as the rifle settles.
        const draw = easeOut(clamp((t - 1.02) / 0.86));
        if (t >= 1.02 && !newMagazine.visible) {
            this.setMagazineVisible(newMagazine, true);
        }
        const drawOffset = 1 - draw;
        newMagazine.root.setLocalPosition(
            newMagazine.baseRootPosition.x + 0.48 * drawOffset,
            newMagazine.baseRootPosition.y - 0.86 * drawOffset,
            newMagazine.baseRootPosition.z + 0.34 * drawOffset
        );
        newMagazine.root.setLocalEulerAngles(
            30 * drawOffset,
            90 + 22 * drawOffset,
            -34 * drawOffset
        );

        if (t >= 2.22) {
            newMagazine.root.setLocalPosition(newMagazine.baseRootPosition);
            newMagazine.root.setLocalEulerAngles(0, 90, 0);
            this.root.setLocalPosition(this.baseWeaponPosition);
            this.root.setLocalEulerAngles(0, 90, 0);
            this.activeMagazine = this.pendingMagazine;
            this.magazineSwapElapsed = -1;
        }
    }

    private setMagazineVisible(magazine: MagazineProp, visible: boolean): void {
        magazine.visible = visible;
        this.walk(magazine.root, (entity) => {
            if (!entity.name.startsWith('Magazine ·')) return;
            const enabled = visible && (magazine.loaded || entity.name !== 'Magazine · cartridges');
            if (entity.render) entity.render.enabled = enabled;
            if (entity.model) entity.model.enabled = enabled;
        });
    }

    private setMagazineMeshesVisible(root: Entity, visible: boolean): void {
        this.walk(root, (entity) => {
            if (!entity.name.startsWith('Magazine ·')) return;
            if (entity.render) entity.render.enabled = visible;
            if (entity.model) entity.model.enabled = visible;
        });
    }

    private setMagazineLoaded(magazine: MagazineProp, loaded: boolean): void {
        magazine.loaded = loaded;
        this.walk(magazine.root, (entity) => {
            if (entity.name !== 'Magazine · cartridges') return;
            if (entity.render) entity.render.enabled = loaded && magazine.visible;
            if (entity.model) entity.model.enabled = loaded && magazine.visible;
        });
    }

    private setWeaponTransform(entity: Entity): void {
        entity.setLocalPosition(0.34, -0.32, -0.62);
        entity.setLocalEulerAngles(0, 90, 0);
        entity.setLocalScale(1, 1, 1);
    }

    private findEntity(root: Entity, predicate: (entity: Entity) => boolean): Entity | null {
        if (predicate(root)) return root;
        for (const child of root.children) {
            const match = this.findEntity(child, predicate);
            if (match) return match;
        }
        return null;
    }

    private walk(root: Entity, visit: (entity: Entity) => void): void {
        visit(root);
        for (const child of root.children) this.walk(child, visit);
    }

    private playOneShot(name: string): void {
        const duration = this.clips.get(name);
        if (duration === undefined) throw new Error(`K74A animation clip "${name}" was not loaded.`);
        this.currentAction = name;
        this.actionRemaining = duration;
        this.layer.transition(name, 0.06);
    }
}

type MagazineProp = {
    root: Entity;
    baseRootPosition: Vec3;
    visible: boolean;
    loaded: boolean;
};

function clamp(value: number): number {
    return Math.max(0, Math.min(1, value));
}

function easeInOut(value: number): number {
    return value * value * (3 - 2 * value);
}

function easeOut(value: number): number {
    return 1 - (1 - value) * (1 - value);
}
