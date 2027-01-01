import { Color, Entity, StandardMaterial, Vec3 } from 'playcanvas';

type Casing = {
    entity: Entity;
    velocity: Vec3;
    rotation: Vec3;
    spin: Vec3;
    life: number;
};

export class ShellCasings {
    private readonly world: Entity;
    private readonly material: StandardMaterial;
    private readonly casings: Casing[] = [];

    constructor(world: Entity) {
        this.world = world;
        this.material = new StandardMaterial();
        this.material.diffuse = new Color().fromString('#b58b45');
        this.material.useMetalness = true;
        this.material.metalness = 0.86;
        this.material.update();
    }

    eject(camera: Entity): void {
        const right = camera.right.clone();
        const up = camera.up.clone();
        const forward = camera.forward.clone();
        const position = camera.getPosition().clone()
            .add(right.clone().mulScalar(0.11))
            .add(up.clone().mulScalar(-0.075))
            .add(forward.clone().mulScalar(0.13));

        const casing = new Entity('ejected-shell-casing');
        casing.addComponent('render', { type: 'cylinder', material: this.material });
        casing.setLocalScale(0.012, 0.035, 0.012);
        casing.setEulerAngles(Math.random() * 360, Math.random() * 360, 90 + Math.random() * 25);
        casing.setPosition(position);
        this.world.addChild(casing);

        this.casings.push({
            entity: casing,
            velocity: right.mulScalar(0.72 + Math.random() * 0.28)
                .add(up.mulScalar(0.9 + Math.random() * 0.6))
                .add(forward.mulScalar((Math.random() - 0.5) * 0.55)),
            rotation: casing.getEulerAngles().clone(),
            spin: new Vec3(520 + Math.random() * 500, 360 + Math.random() * 520, 420 + Math.random() * 600),
            life: 2.8
        });
    }

    update(dt: number): void {
        for (let i = this.casings.length - 1; i >= 0; i--) {
            const casing = this.casings[i];
            casing.life -= dt;
            if (casing.life <= 0) {
                casing.entity.destroy();
                this.casings.splice(i, 1);
                continue;
            }

            casing.velocity.y -= 5.5 * dt;
            const position = casing.entity.getPosition().clone()
                .add(casing.velocity.clone().mulScalar(dt));
            if (position.y < 0.025) {
                position.y = 0.025;
                casing.velocity.y = Math.abs(casing.velocity.y) * 0.24;
                casing.velocity.x *= 0.68;
                casing.velocity.z *= 0.68;
            }
            casing.entity.setPosition(position);
            casing.rotation.x += casing.spin.x * dt;
            casing.rotation.y += casing.spin.y * dt;
            casing.rotation.z += casing.spin.z * dt;
            casing.entity.setEulerAngles(casing.rotation);
        }
    }

    destroy(): void {
        for (const casing of this.casings) casing.entity.destroy();
        this.casings.length = 0;
        this.material.destroy();
    }
}
