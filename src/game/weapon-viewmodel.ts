import { Asset, Entity } from 'playcanvas';
import type { ContainerResource } from 'playcanvas';

/**
 * First-person K74A viewmodel.
 *
 * The model's own GLB rig drives the magazine, charging handle, trigger and
 * weapon body. Gameplay code only selects authored animation clips.
 */
export class WeaponViewModel {
    private readonly root: Entity;
    private readonly layer: NonNullable<Entity['anim']>['baseLayer'];
    private readonly clips = new Map<string, number>();
    private actionRemaining = 0;
    private currentAction: string | null = null;

    constructor(camera: Entity, asset: Asset) {
        const container = asset.resource as ContainerResource | null;
        if (!container) {
            throw new Error('K74A rifle container did not load. Check public/assets/K74A_Rifle.glb.');
        }

        this.root = container.instantiateRenderEntity();
        this.root.name = 'K74A first-person weapon';
        this.root.setLocalPosition(0.34, -0.32, -0.62);
        // The K74A asset's barrel runs along local +X; align it with camera forward (-Z).
        this.root.setLocalEulerAngles(0, 90, 0);
        this.root.setLocalScale(1, 1, 1);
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

            const name = track.name;
            this.clips.set(name, track.duration);
            animation.assignAnimation(name, track, undefined, 1, loopingClips.has(name));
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
        this.layer.play('Idle');
    }

    fire(): void {
        this.playOneShot('Fire_Single');
    }

    reload(empty: boolean): void {
        this.playOneShot(empty ? 'Reload_Empty' : 'Reload');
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
        if (this.currentAction === 'Reload' || this.currentAction === 'Inspect') return false;
        this.playOneShot('Inspect');
        return true;
    }

    update(dt: number): void {
        if (!this.currentAction) return;

        this.actionRemaining -= dt;
        if (this.actionRemaining <= 0) {
            this.currentAction = null;
            this.layer.transition('Idle', 0.12);
        }
    }

    destroy(): void {
        this.root.destroy();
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
