import { Color, Entity, StandardMaterial } from 'playcanvas';

function material(color: string, metalness = 0): StandardMaterial {
    const result = new StandardMaterial();
    result.diffuse = new Color().fromString(color);
    result.metalness = metalness;
    result.roughness = 0.58;
    result.update();
    return result;
}

export class WeaponViewModel {
    private readonly root: Entity;
    private readonly magazine: Entity;
    private readonly bodyMaterial = material('#252b30', 0.55);
    private readonly darkMaterial = material('#111519', 0.25);
    private readonly metalMaterial = material('#58616a', 0.82);
    private readonly opticMaterial = material('#090e12', 0.3);
    private recoil = 0;
    private reloadTime = 0;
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
        this.magazine = this.addPart('magazine', 'box', this.metalMaterial, [0, -0.17, -0.055], [0.105, 0.23, 0.17], [8, 0, 0]);
        this.addPart('top-rail', 'box', this.darkMaterial, [0, 0.12, -0.08], [0.055, 0.025, 0.42]);
        this.addPart('optic-body', 'box', this.opticMaterial, [0, 0.205, -0.04], [0.11, 0.13, 0.15]);
        this.addPart('optic-lens', 'box', this.metalMaterial, [0, 0.205, -0.12], [0.115, 0.07, 0.018]);
        this.addPart('front-sight', 'box', this.darkMaterial, [0, 0.105, -0.79], [0.025, 0.07, 0.035]);
        this.addPart('side-rail-left', 'box', this.metalMaterial, [-0.078, 0, -0.39], [0.018, 0.055, 0.26]);
        this.addPart('side-rail-right', 'box', this.metalMaterial, [0.078, 0, -0.39], [0.018, 0.055, 0.26]);
    }

    fire(): void {
        this.recoil = Math.min(1, this.recoil + 0.72);
    }

    reload(): void {
        this.reloadTime = 1.8;
    }

    update(dt: number): void {
        this.elapsed += dt;
        this.recoil *= Math.exp(-19 * dt);
        this.reloadTime = Math.max(0, this.reloadTime - dt);
        const reloadProgress = 1 - this.reloadTime / 1.8;
        const reloadDip = Math.sin(Math.PI * reloadProgress);
        const idleX = Math.sin(this.elapsed * 1.15) * 0.004;
        const idleY = Math.sin(this.elapsed * 2.3) * 0.006;

        this.root.setLocalPosition(
            0.34 + idleX,
            -0.32 + idleY - reloadDip * 0.13,
            -0.62 + this.recoil * 0.075
        );
        this.root.setLocalEulerAngles(
            -this.recoil * 4 - reloadDip * 17,
            Math.sin(this.elapsed * 1.15) * 0.45,
            Math.sin(this.elapsed * 2.3) * 0.35
        );
        const magazineDrop = Math.max(0, Math.sin(Math.PI * Math.min(1, reloadProgress * 1.65))) * 0.11;
        this.magazine.setLocalPosition(0, -0.17 - magazineDrop, -0.055);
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
