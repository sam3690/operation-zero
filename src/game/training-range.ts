import { Color, Entity, StandardMaterial, Vec3 } from 'playcanvas';

import { CombatTarget } from './combat';

export type TrainingDummy = {
    entity: Entity;
    health: CombatTarget;
    baseMaterial: StandardMaterial;
    hitMaterial: StandardMaterial;
    flashUntil: number;
    respawnAt: number;
};

export type TrainingRangeInstance = {
    root: Entity;
    targets: TrainingDummy[];
    targetByEntity: Map<Entity, TrainingDummy>;
    update(now: number): void;
};

function material(hex: string): StandardMaterial {
    const result = new StandardMaterial();
    result.diffuse = new Color().fromString(hex);
    result.metalness = 0.35;
    result.gloss = 55;
    result.update();
    return result;
}

function staticBox(
    parent: Entity,
    name: string,
    size: Vec3,
    position: Vec3,
    surface: StandardMaterial
): Entity {
    const entity = new Entity(name);
    entity.addComponent('render', { type: 'box', material: surface });
    entity.setLocalScale(size);
    entity.setPosition(position);
    entity.addComponent('collision', {
        type: 'box',
        halfExtents: new Vec3(size.x * 0.5, size.y * 0.5, size.z * 0.5)
    });
    entity.addComponent('rigidbody', { type: 'static' });
    parent.addChild(entity);
    return entity;
}

/**
 * Builds a temporary, self-contained target lane around the current spawn.
 * The existing starter level remains loaded; this is a combat test fixture,
 * not the final BLACKSITE environment.
 */
export function createTrainingRange(parent: Entity, spawn: Vec3): TrainingRangeInstance {
    const root = new Entity('training-range');
    parent.addChild(root);

    const concrete = material('#252f38');
    const wall = material('#111a22');
    const plate = material('#788b91');
    const plateHit = material('#e4a24b');

    staticBox(
        root,
        'range-floor',
        new Vec3(14, 0.4, 30),
        new Vec3(spawn.x, spawn.y - 0.2, spawn.z - 8),
        concrete
    );

    staticBox(
        root,
        'range-left-wall',
        new Vec3(0.25, 3.2, 30),
        new Vec3(spawn.x - 7, spawn.y + 1.4, spawn.z - 8),
        wall
    );
    staticBox(
        root,
        'range-right-wall',
        new Vec3(0.25, 3.2, 30),
        new Vec3(spawn.x + 7, spawn.y + 1.4, spawn.z - 8),
        wall
    );
    staticBox(
        root,
        'range-back-wall',
        new Vec3(14, 3.2, 0.25),
        new Vec3(spawn.x, spawn.y + 1.4, spawn.z + 7),
        wall
    );

    const targets: TrainingDummy[] = [];
    const targetByEntity = new Map<Entity, TrainingDummy>();
    const targetPositions = [
        new Vec3(spawn.x - 3.2, spawn.y + 1.55, spawn.z - 15),
        new Vec3(spawn.x, spawn.y + 1.55, spawn.z - 15),
        new Vec3(spawn.x + 3.2, spawn.y + 1.55, spawn.z - 15)
    ];

    targetPositions.forEach((position, index) => {
        const entity = staticBox(
            root,
            `training-target-${index + 1}`,
            new Vec3(1.1, 1.8, 0.28),
            position,
            plate
        );
        entity.tags.add('training-target');

        const target: TrainingDummy = {
            entity,
            health: new CombatTarget(`target-${index + 1}`, 100),
            baseMaterial: plate,
            hitMaterial: plateHit,
            flashUntil: 0,
            respawnAt: 0
        };
        targets.push(target);
        targetByEntity.set(entity, target);
    });

    return {
        root,
        targets,
        targetByEntity,
        update(now: number) {
            for (const target of targets) {
                if (target.respawnAt > 0 && now >= target.respawnAt) {
                    target.health.reset();
                    target.entity.enabled = true;
                    target.entity.render!.material = target.baseMaterial;
                    target.respawnAt = 0;
                    target.flashUntil = 0;
                } else if (target.flashUntil > 0 && now >= target.flashUntil && target.entity.enabled) {
                    target.entity.render!.material = target.baseMaterial;
                    target.flashUntil = 0;
                }
            }
        }
    };
}
