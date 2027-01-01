import type { Asset, ContainerResource, Entity } from 'playcanvas';

/**
 * First-person K74A viewmodel.
 *
 * The rifle body keeps its authored animations. Magazine replacement is driven
 * independently so the old magazine visibly leaves and a second magazine
 * enters, rather than relying on the GLB's reload clip to do both.
 */
export class WeaponViewModel {
    private readonly root: Entity;
    private readonly layer: NonNullable<NonNullable<Entity['anim']>['baseLayer']>;
    private readonly magazines: [MagazineProp, MagazineProp];
    private activeMagazine = 0;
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
        camera.addChild(this.root);

        // Keep the authored rifle animation for the weapon body and controls.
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

        // The source GLB has separately named magazine mesh nodes and a
        // dedicated Magazine joint. Use two isolated instances of that
        // existing geometry so one can leave while the replacement enters.
        this.magazines = [
            this.createMagazineProp(container, camera, 'K74A magazine A'),
            this.createMagazineProp(container, camera, 'K74A magazine B')
        ];
        this.setMagazineVisible(this.magazines[0], true);
        this.setMagazineVisible(this.magazines[1], false);
        this.activeMagazine = 0;

        // Hide the original magazine meshes; the independently animated
        // magazine instances above now render in their place.
        this.setMagazineMeshesVisible(this.root, false);
        this.layer.play('Idle');
    }

    fire(): void {
        this.playOneShot('Fire_Single');
    }

    reload(empty: boolean): void {
        const clip = empty ? 'Reload_Empty' : 'Reload';
        this.playOneShot(clip);
        this.beginMagazineSwap();
    }

    reloadDurationMs(empty: boolean): number {
        const clip = empty ? 'Reload_Empty' : 'Reload';
        const duration = this.clips.get(clip);
        if (duration === undefined) {
            throw new Error(`K74A animation clip "${clip}" was not loaded.`);
        }
        return duration * 1000;
    }

    inspect(): boolean {
        if (this.currentAction?.startsWith('Reload') || this.currentAction === 'Inspect') return false;
        this.playOneShot('Inspect');
        return true;
    }

    update(dt: number): void {
        if (this.magazineSwapElapsed >= 0) {
            this.updateMagazineSwap(dt);
        }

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
        if (!magazineBone) {
            throw new Error('K74A GLB is missing the Magazine skeleton joint.');
        }

        let meshCount = 0;
        this.walk(root, (entity) => {
            const isMagazineMesh = entity.name.startsWith('Magazine ·');
            if (entity.render) {
                entity.render.enabled = isMagazineMesh;
                if (isMagazineMesh) meshCount++;
            }
            if (entity.model) {
                entity.model.enabled = isMagazineMesh;
                if (isMagazineMesh) meshCount++;
            }
        });
        if (meshCount === 0) {
            throw new Error('K74A GLB magazine mesh nodes were not found.');
        }

        return {
            root,
            bone: magazineBone,
            basePosition: magazineBone.getLocalPosition().clone(),
            visible: false
        };
    }

    private beginMagazineSwap(): void {
        const oldMagazine = this.magazines[this.activeMagazine];
        const newIndex = 1 - this.activeMagazine;
        const newMagazine = this.magazines[newIndex];

        this.setMagazineVisible(oldMagazine, true);
        this.setMagazineVisible(newMagazine, false);
        oldMagazine.bone.setLocalPosition(oldMagazine.basePosition);
        newMagazine.bone.setLocalPosition(newMagazine.basePosition);
        this.magazineSwapElapsed = 0;
        this.pendingMagazine = newIndex;
    }

    private pendingMagazine = 1;

    private updateMagazineSwap(dt: number): void {
        this.magazineSwapElapsed += dt;
        const oldMagazine = this.magazines[this.activeMagazine];
        const newMagazine = this.magazines[this.pendingMagazine];

        // Pull the spent magazine down and clear it from view.
        const removeProgress = Math.max(0, Math.min(1, (this.magazineSwapElapsed - 0.35) / 0.65));
        oldMagazine.bone.setLocalPosition(
            oldMagazine.basePosition.x,
            oldMagazine.basePosition.y - 0.48 * removeProgress,
            oldMagazine.basePosition.z + 0.10 * removeProgress
        );

        // Bring the replacement up after the old magazine has cleared.
        const insertProgress = Math.max(0, Math.min(1, (this.magazineSwapElapsed - 1.12) / 0.62));
        if (insertProgress > 0 && !newMagazine.visible) {
            this.setMagazineVisible(newMagazine, true);
        }
        newMagazine.bone.setLocalPosition(
            newMagazine.basePosition.x,
            newMagazine.basePosition.y - 0.48 * (1 - insertProgress),
            newMagazine.basePosition.z + 0.10 * (1 - insertProgress)
        );

        if (this.magazineSwapElapsed >= 1.82) {
            this.setMagazineVisible(oldMagazine, false);
            newMagazine.bone.setLocalPosition(newMagazine.basePosition);
            this.activeMagazine = this.pendingMagazine;
            this.magazineSwapElapsed = -1;
        }
    }

    private setMagazineVisible(magazine: MagazineProp, visible: boolean): void {
        magazine.visible = visible;
        this.setMagazineMeshesVisible(magazine.root, visible);
    }

    private setMagazineMeshesVisible(root: Entity, visible: boolean): void {
        this.walk(root, (entity) => {
            if (!entity.name.startsWith('Magazine ·')) return;
            if (entity.render) entity.render.enabled = visible;
            if (entity.model) entity.model.enabled = visible;
        });
    }

    private setWeaponTransform(entity: Entity): void {
        entity.setLocalPosition(0.34, -0.32, -0.62);
        // The K74A asset's barrel runs along local +X; align it with camera forward (-Z).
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
        if (duration === undefined) {
            throw new Error(`K74A animation clip "${name}" was not loaded.`);
        }

        this.currentAction = name;
        this.actionRemaining = duration;
        this.layer.transition(name, 0.06);
    }
}

type MagazineProp = {
    root: Entity;
    bone: Entity;
    basePosition: import('playcanvas').Vec3;
    visible: boolean;
};
