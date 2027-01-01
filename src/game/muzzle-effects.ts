import { BLEND_NORMAL, Color, Entity, StandardMaterial, Vec3 } from 'playcanvas';

type SmokePuff = {
    entity: Entity;
    material: StandardMaterial;
    velocity: Vec3;
    life: number;
    maxLife: number;
};

export class MuzzleEffects {
    private readonly camera: Entity;
    private readonly world: Entity;
    private readonly flash: Entity;
    private readonly smoke: SmokePuff[] = [];
    private flashTime = 0;
    private readonly flashMaterials: StandardMaterial[] = [];

    constructor(camera: Entity, world: Entity) {
        this.camera = camera;
        this.world = world;
        this.flash = new Entity('muzzle-flash-visual');
        this.flash.setLocalPosition(0.34, -0.30, -1.55);
        camera.addChild(this.flash);

        const outer = this.createFlashMaterial('#ff8b2b', 3.5);
        const inner = this.createFlashMaterial('#fff0a8', 5);
        this.flashMaterials.push(outer, inner);

        const flame = new Entity('muzzle-flash-flame');
        flame.addComponent('render', { type: 'sphere', material: outer });
        flame.setLocalScale(0.12, 0.12, 0.34);
        this.flash.addChild(flame);

        const core = new Entity('muzzle-flash-core');
        core.addComponent('render', { type: 'sphere', material: inner });
        core.setLocalPosition(0, 0, -0.08);
        core.setLocalScale(0.065, 0.065, 0.22);
        this.flash.addChild(core);
        this.flash.enabled = false;
    }

    fire(): void {
        this.flash.enabled = true;
        this.flashTime = 0.052;

        const origin = this.camera.getPosition().clone()
            .add(this.camera.forward.clone().mulScalar(1.48))
            .add(new Vec3(0.34, -0.30, 0));
        for (let i = 0; i < 2; i++) {
            const material = new StandardMaterial();
            material.diffuse = new Color(0.34, 0.36, 0.38);
            material.opacity = 0.17;
            material.blendType = BLEND_NORMAL;
            material.depthWrite = false;
            material.update();

            const puff = new Entity('muzzle-smoke-puff');
            puff.addComponent('render', { type: 'sphere', material });
            puff.setPosition(origin.clone().add(new Vec3(
                (Math.random() - 0.5) * 0.09,
                (Math.random() - 0.5) * 0.07,
                (Math.random() - 0.5) * 0.08
            )));
            const size = 0.055 + Math.random() * 0.035;
            puff.setLocalScale(size, size, size);
            this.world.addChild(puff);
            this.smoke.push({
                entity: puff,
                material,
                velocity: this.camera.forward.clone().mulScalar(0.16 + Math.random() * 0.12)
                    .add(new Vec3(0, 0.12 + Math.random() * 0.1, 0)),
                life: 0.42 + Math.random() * 0.18,
                maxLife: 0.6
            });
        }
    }

    update(dt: number): void {
        this.flashTime = Math.max(0, this.flashTime - dt);
        this.flash.enabled = this.flashTime > 0;
        for (let i = this.smoke.length - 1; i >= 0; i--) {
            const puff = this.smoke[i];
            puff.life -= dt;
            if (puff.life <= 0) {
                puff.entity.destroy();
                puff.material.destroy();
                this.smoke.splice(i, 1);
                continue;
            }
            const position = puff.entity.getPosition();
            position.add(puff.velocity.clone().mulScalar(dt));
            puff.entity.setPosition(position);
            const growth = 1 + (1 - puff.life / puff.maxLife) * 2.2;
            const scale = 0.07 * growth;
            puff.entity.setLocalScale(scale, scale, scale);
            puff.material.opacity = 0.17 * Math.max(0, puff.life / puff.maxLife);
            puff.material.update();
        }
    }

    destroy(): void {
        this.flash.destroy();
        for (const puff of this.smoke) {
            puff.entity.destroy();
            puff.material.destroy();
        }
        this.smoke.length = 0;
        for (const material of this.flashMaterials) material.destroy();
    }

    private createFlashMaterial(color: string, intensity: number): StandardMaterial {
        const material = new StandardMaterial();
        material.diffuse = new Color().fromString(color);
        material.emissive = new Color().fromString(color);
        material.emissiveIntensity = intensity;
        material.update();
        return material;
    }
}
