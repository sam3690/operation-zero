import { Color, Entity, StandardMaterial } from 'playcanvas';

const RELOAD_SECONDS = 2.2;
const INSPECT_SECONDS = 2.4;

function material(color: string, metalness = 0): StandardMaterial {
    const result = new StandardMaterial();
    result.diffuse = new Color().fromString(color);
    result.useMetalness = true;
    result.metalness = metalness;
    result.update();
    return result;
}

function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

function easeOut(value: number): number {
    const t = clamp01(value);
    return 1 - (1 - t) * (1 - t) * (1 - t);
}

export class WeaponViewModel {
    private readonly root: Entity;
    private readonly magazine: Entity;
    private readonly spareMagazine: Entity;
    private readonly boltCarrier: Entity;
    private readonly chargingHandle: Entity;
    private readonly bodyMaterial = material('#252b30', 0.55);
    private readonly darkMaterial = material('#111519', 0.25);
    private readonly metalMaterial = material('#58616a', 0.82);
    private readonly opticMaterial = material('#090e12', 0.3);
    private recoil = 0;
    private reloadTime = 0;
    private inspectTime = 0;
    private elapsed = 0;

    constructor(camera: Entity) {
        this.root = new Entity('first-person-rifle');
        this.root.setLocalPosition(0.34, -0.32, -0.62);
        camera.addChild(this.root);

        this.addPart('receiver', 'box', this.bodyMaterial, [0, 0, 0], [0.17, 0.15, 0.48]);
        this.addPart('upper-receiver', 'box', this.metalMaterial, [0, 0.075, -0.035], [0.13, 0.045, 0.36]);
        this.addPart('handguard', 'box', this.darkMaterial, [0, -0.005, -0.39], [0.145, 0.12, 0.34]);
        this.addPart('barrel', 'cylinder', this.metalMaterial, [0, 0.005, -0.72], [0.035, 0.34, 0.035], [90, 0, 0]);
        this.addPart('muzzle-device', 'cylinder', this.darkMaterial, [0, 0.005, -0.91], [0.052, 0.075, 0.052], [90, 0, 0]);
        this.addPart('stock', 'box', this.darkMaterial, [0, 0.015, 0.39], [0.15, 0.12, 0.34]);
        this.addPart('pistol-grip', 'box', this.darkMaterial, [0, -0.15, 0.13], [0.105, 0.22, 0.13], [-12, 0, 0]);

        this.magazine = this.addPart('magazine-empty', 'box', this.metalMaterial, [0, -0.17, -0.055], [0.105, 0.23, 0.17], [8, 0, 0]);
        this.spareMagazine = this.addPart('magazine-replacement', 'box', this.metalMaterial, [0, -0.48, -0.055], [0.105, 0.23, 0.17], [8, 0, 0]);
        this.spareMagazine.enabled = false;

        this.addPart('top-rail', 'box', this.darkMaterial, [0, 0.12, -0.08], [0.055, 0.025, 0.42]);
        this.addPart('optic-body', 'box', this.opticMaterial, [0, 0.205, -0.04], [0.11, 0.13, 0.15]);
        this.addPart('optic-lens', 'box', this.metalMaterial, [0, 0.205, -0.12], [0.115, 0.07, 0.018]);
        this.addPart('front-sight', 'box', this.darkMaterial, [0, 0.105, -0.79], [0.025, 0.07, 0.035]);
        this.addPart('side-rail-left', 'box', this.metalMaterial, [-0.078, 0, -0.39], [0.018, 0.055, 0.26]);
        this.addPart('side-rail-right', 'box', this.metalMaterial, [0.078, 0, -0.39], [0.018, 0.055, 0.26]);

        // Ejection port, bolt carrier and charging handle are independent moving parts.
        this.addPart('ejection-port', 'box', this.opticMaterial, [0.087, 0.018, -0.025], [0.008, 0.065, 0.14]);
        this.boltCarrier = this.addPart('bolt-carrier', 'box', this.metalMaterial, [0.025, 0.105, 0.035], [0.075, 0.018, 0.17]);
        this.chargingHandle = this.addPart('charging-handle', 'box', this.darkMaterial, [0.085, 0.105, 0.035], [0.055, 0.025, 0.035]);
        this.addPart('selector-switch', 'box', this.metalMaterial, [0.092, 0.015, 0.105], [0.018, 0.018, 0.055], [0, 0, 24]);
        this.addPart('trigger-guard', 'box', this.darkMaterial, [0, -0.105, 0.035], [0.09, 0.012, 0.105]);
        this.addPart('trigger', 'box', this.metalMaterial, [0, -0.105, 0.005], [0.012, 0.045, 0.018], [12, 0, 0]);
        for (let i = 0; i < 6; i++) {
            this.addPart(`handguard-slot-${i}`, 'box', this.opticMaterial,
                [0, 0.058, -0.28 - i * 0.037], [0.12, 0.008, 0.012]);
        }
    }

    fire(): void {
        this.recoil = Math.min(1, this.recoil + 0.72);
    }

    reload(): void {
        this.inspectTime = 0;
        this.reloadTime = RELOAD_SECONDS;
    }

    inspect(): boolean {
        if (this.reloadTime > 0 || this.inspectTime > 0) return false;
        this.inspectTime = INSPECT_SECONDS;
        return true;
    }

    update(dt: number): void {
        this.elapsed += dt;
        this.recoil *= Math.exp(-19 * dt);
        this.reloadTime = Math.max(0, this.reloadTime - dt);
        this.inspectTime = Math.max(0, this.inspectTime - dt);

        const reloadProgress = this.reloadTime > 0 ? 1 - this.reloadTime / RELOAD_SECONDS : 1;
        const reloadDip = this.reloadTime > 0 ? Math.sin(Math.PI * reloadProgress) : 0;
        const idleX = Math.sin(this.elapsed * 1.15) * 0.004;
        const idleY = Math.sin(this.elapsed * 2.3) * 0.006;
        const inspectProgress = this.inspectTime > 0 ? 1 - this.inspectTime / INSPECT_SECONDS : 1;
        const inspectBlend = this.inspectTime > 0 ? Math.sin(Math.PI * inspectProgress) : 0;

        this.root.setLocalPosition(
            0.34 + idleX - inspectBlend * 0.12,
            -0.32 + idleY - reloadDip * 0.13 + inspectBlend * 0.08,
            -0.62 + this.recoil * 0.075 + inspectBlend * 0.13
        );
        this.root.setLocalEulerAngles(
            -this.recoil * 4 - reloadDip * 17 - inspectBlend * 9,
            Math.sin(this.elapsed * 1.15) * 0.45 - inspectBlend * 31,
            Math.sin(this.elapsed * 2.3) * 0.35 + inspectBlend * 19
        );

        // Release the spent magazine, hold the well empty, then seat a fresh one.
        if (this.reloadTime > 0) {
            const spentDrop = easeOut((reloadProgress - 0.16) / 0.28);
            const freshInsert = easeOut((reloadProgress - 0.57) / 0.25);
            this.magazine.enabled = reloadProgress < 0.49;
            this.magazine.setLocalPosition(0, -0.17 - spentDrop * 0.31, -0.055 + spentDrop * 0.035);
            this.spareMagazine.enabled = reloadProgress >= 0.49;
            this.spareMagazine.setLocalPosition(0, -0.48 + freshInsert * 0.31, -0.055);
        } else {
            this.magazine.enabled = true;
            this.magazine.setLocalPosition(0, -0.17, -0.055);
            this.spareMagazine.enabled = false;
        }

        // Pull the charging handle and bolt carrier after the fresh magazine seats.
        const boltPull = this.reloadTime > 0
            ? Math.sin(Math.PI * clamp01((reloadProgress - 0.82) / 0.16))
            : 0;
        this.boltCarrier.setLocalPosition(0.025, 0.105, 0.035 + boltPull * 0.075);
        this.chargingHandle.setLocalPosition(0.085, 0.105, 0.035 + boltPull * 0.075);
    }

    destroy(): void {
        this.root.destroy();
        this.bodyMaterial.destroy();
        this.darkMaterial.destroy();
        this.metalMaterial.destroy();
        this.opticMaterial.destroy();
    }

    private addPart(
        name: string,
        type: 'box' | 'cylinder',
        surface: StandardMaterial,
        position: [number, number, number],
        scale: [number, number, number],
        rotation: [number, number, number] = [0, 0, 0]
    ): Entity {
        const part = new Entity(name);
        part.addComponent('render', { type, material: surface });
        part.setLocalPosition(...position);
        part.setLocalScale(...scale);
        part.setLocalEulerAngles(...rotation);
        this.root.addChild(part);
        return part;
    }
}
