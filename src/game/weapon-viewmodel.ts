import type { Asset, ContainerResource, Entity, Vec3 } from 'playcanvas';

/**
 * First-person K74A viewmodel. Magazine props mirror the rifle animation while
 * attached, then removal and replacement are staged independently in camera space.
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
            this.createMagazineProp(container, camera, 'K74A magazine A', loopingClips),
            this.createMagazineProp(container, camera, 'K74A magazine B', loopingClips)
        ];
        this.setMagazineVisible(this.magazines[0], false);
        this.setMagazineLoaded(this.magazines[0], true);
        this.setMagazineVisible(this.magazines[1], false);
        this.setMagazineLoaded(this.magazines[1], true);
        this.setMagazineMeshesVisible(this.root, true);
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
            for (const magazine of this.magazines) magazine.layer.transition('Idle', 0.12);
        }
    }

    destroy(): void {
        this.root.destroy();
        this.magazines[0].root.destroy();
        this.magazines[1].root.destroy();
    }

    private createMagazineProp(
        container: ContainerResource,
        camera: Entity,
        name: string,
        loopingClips: Set<string>
    ): MagazineProp {
        const root = container.instantiateRenderEntity();
        root.name = name;
        this.setWeaponTransform(root);
        camera.addChild(root);

        root.addComponent('anim', { activate: true });
        const animation = root.anim;
        if (!animation) throw new Error('PlayCanvas AnimComponentSystem is required for magazine props.');
        for (const clipAsset of container.animations) {
            const track = clipAsset.resource;
            if (track) animation.assignAnimation(track.name, track, undefined, 1, loopingClips.has(track.name));
        }
        const layer = animation.baseLayer;
        if (!layer) throw new Error('PlayCanvas did not create a magazine animation base layer.');
        layer.play('Idle');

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
            layer,
            baseRootPosition: root.getLocalPosition().clone(),
            visible: false,
            loaded: true,
            detached: false,
            ejectionPower: 0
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
        this.setMagazineMeshesVisible(this.root, false);
        oldMagazine.root.setLocalPosition(oldMagazine.baseRootPosition);
        newMagazine.root.setLocalPosition(newMagazine.baseRootPosition);
        oldMagazine.detached = false;
        oldMagazine.ejectionPower = 0;
        oldMagazine.root.anim!.enabled = true;
        newMagazine.root.anim!.enabled = true;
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

        const weaponPosition = this.root.getLocalPosition();
        const weaponAngles = this.root.getLocalEulerAngles();
        oldMagazine.root.setLocalPosition(weaponPosition);
        oldMagazine.root.setLocalEulerAngles(weaponAngles);
        newMagazine.root.setLocalPosition(weaponPosition);
        newMagazine.root.setLocalEulerAngles(weaponAngles);

        const releaseTime = 0.075;
        if (t >= releaseTime && !oldMagazine.detached) {
            oldMagazine.detached = true;
            oldMagazine.ejectionPower = impulse;
            oldMagazine.root.anim!.enabled = false;
        }
        const flightTime = Math.max(0, t - releaseTime);
        const ejectionDistance = 8 * oldMagazine.ejectionPower * flightTime;
        const forwardDistance = 8.5 * oldMagazine.ejectionPower * flightTime;
        const flight = easeOut(clamp(flightTime / 0.22));
        oldMagazine.root.setLocalPosition(
            weaponPosition.x + ejectionDistance,
            weaponPosition.y + 0.8 * oldMagazine.ejectionPower * flightTime - 1.8 * flightTime * flightTime,
            weaponPosition.z - forwardDistance
        );
        oldMagazine.root.setLocalEulerAngles(
            18 * oldMagazine.ejectionPower + 300 * oldMagazine.ejectionPower * flight,
            weaponAngles.y - 130 * flight,
            weaponAngles.z + 240 * oldMagazine.ejectionPower * flight
        );

        // Hide it only after the twist-driven throw has cleared the right edge.
        if (ejectionDistance >= 3.6 && oldMagazine.visible) {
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
            weaponPosition.x + 0.48 * drawOffset,
            weaponPosition.y - 0.86 * drawOffset,
            weaponPosition.z + 0.34 * drawOffset
        );
        newMagazine.root.setLocalEulerAngles(
            weaponAngles.x + 30 * drawOffset,
            weaponAngles.y + 22 * drawOffset,
            weaponAngles.z - 34 * drawOffset
        );

        if (t >= 2.22) {
            this.setMagazineVisible(newMagazine, false);
            this.setMagazineMeshesVisible(this.root, true);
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
        for (const magazine of this.magazines) magazine.root.anim!.enabled = true;
        this.layer.transition(name, 0.06);
        for (const magazine of this.magazines) magazine.layer.transition(name, 0.06);
    }
}

type MagazineProp = {
    root: Entity;
    layer: NonNullable<NonNullable<Entity['anim']>['baseLayer']>;
    baseRootPosition: Vec3;
    visible: boolean;
    loaded: boolean;
    detached: boolean;
    ejectionPower: number;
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
