import { Color, Entity, StandardMaterial, Vec3 } from 'playcanvas';

type Spark = {
    entity: Entity;
    velocity: Vec3;
    life: number;
    maxLife: number;
    kind: 'flash' | 'spark';
};

/**
 * Small pooled-in-spirit impact bursts for the prototype.
 * Effects are local render entities and do not participate in physics.
 */
export class BulletImpacts {
    private readonly material = new StandardMaterial();
    private readonly sparks: Spark[] = [];
    private readonly parent: Entity;

    constructor(parent: Entity) {
        this.parent = parent;
        this.material.diffuse = new Color(1, 0.48, 0.12);
        this.material.emissive = new Color(1, 0.22, 0.035);
        this.material.emissiveIntensity = 1.8;
        this.material.update();
    }

    emit(point: Vec3, normal: Vec3): void {
        const center = new Entity('bullet-impact-flash');
        center.addComponent('render', { type: 'sphere', material: this.material });
        center.setPosition(point.clone().add(normal.clone().mulScalar(0.025)));
        center.setLocalScale(0.095, 0.095, 0.095);
        this.parent.addChild(center);
        this.sparks.push({
            entity: center,
            velocity: normal.clone().mulScalar(0.15),
            life: 0.075,
            maxLife: 0.075,
            kind: 'flash'
        });

        for (let i = 0; i < 6; i++) {
            const direction = normal.clone().add(new Vec3(
                (Math.random() - 0.5) * 1.8,
                (Math.random() - 0.5) * 1.8,
                (Math.random() - 0.5) * 1.8
            )).normalize();
            const spark = new Entity('bullet-impact-spark');
            spark.addComponent('render', { type: 'box', material: this.material });
            spark.setPosition(point.clone().add(normal.clone().mulScalar(0.035)));
            const length = 0.035 + Math.random() * 0.035;
            spark.setLocalScale(0.012, 0.012, length);
            this.parent.addChild(spark);
            this.sparks.push({
                entity: spark,
                velocity: direction.mulScalar(1.2 + Math.random() * 2.2),
                life: 0.16 + Math.random() * 0.12,
                maxLife: 0.28,
                kind: 'spark'
            });
        }
    }

    update(dt: number): void {
        for (let i = this.sparks.length - 1; i >= 0; i--) {
            const spark = this.sparks[i];
            spark.life -= dt;
            if (spark.life <= 0) {
                spark.entity.destroy();
                this.sparks.splice(i, 1);
                continue;
            }

            const position = spark.entity.getPosition();
            position.add(spark.velocity.clone().mulScalar(dt));
            spark.velocity.y -= 5.5 * dt;
            spark.entity.setPosition(position);
            const fade = Math.max(0.12, spark.life / spark.maxLife);
            if (spark.kind === 'flash') {
                spark.entity.setLocalScale(0.095 * fade, 0.095 * fade, 0.095 * fade);
            } else {
                spark.entity.setLocalScale(0.012 * fade, 0.012 * fade, 0.055 * fade);
            }
        }
    }

    destroy(): void {
        for (const spark of this.sparks) spark.entity.destroy();
        this.sparks.length = 0;
        this.material.destroy();
    }
}
