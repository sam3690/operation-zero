import { Color, Entity, StandardMaterial, Vec3 } from 'playcanvas';

import { CombatTarget } from './combat';

export type EnvironmentTarget = {
    entity: Entity;
    health: CombatTarget;
    respawnAt: number;
};

export type EnvironmentInstance = {
    root: Entity;
    spawn: Vec3;
    targets: EnvironmentTarget[];
    update(now: number): void;
};

function material(hex: string): StandardMaterial {
    const surface = new StandardMaterial();
    surface.diffuse = new Color().fromString(hex);
    // This first-pass greybox must remain visible regardless of scene lighting.
    // We can switch to physically lit materials once the environment lighting
    // and art pass are built and validated.
    surface.useLighting = false;
    surface.update();
    return surface;
}

function box(
    parent: Entity,
    name: string,
    size: Vec3,
    position: Vec3,
    surface: StandardMaterial,
    collidable = true
): Entity {
    const entity = new Entity(name);
    entity.addComponent('render', { type: 'box', material: surface });
    entity.setLocalScale(size);
    entity.setLocalPosition(position);
    if (collidable) {
        // The entity scale already scales the default unit-box collider.
        // Keep local half-extents at 0.5 to avoid applying dimensions twice.
        entity.addComponent('collision', {
            type: 'box',
            halfExtents: new Vec3(0.5, 0.5, 0.5)
        });
        entity.addComponent('rigidbody', { type: 'static' });
    }
    parent.addChild(entity);
    return entity;
}

/**
 * First playable BLACKSITE greybox. The long central route connects five
 * readable combat zones; all architecture and cover is built from simple,
 * collidable primitives so layout can be tuned before art assets are added.
 */
export function createEnvironment(parent: Entity): EnvironmentInstance {
    const root = new Entity('BLACKSITE | greybox');
    parent.addChild(root);

    const floor = material('#343b42', 0.12, 28);
    const wall = material('#56616a', 0.08, 30);
    const darkWall = material('#303a43', 0.12, 42);
    const trim = material('#c08a3e', 0.45, 58);
    const cover = material('#68747b', 0.28, 48);
    const targetSurface = material('#aab4b8', 0.35, 62);

    // Continuous foundation and perimeter. Dimensions are metres.
    // Keep the visible floor and its physics collider separate: the collider
    // uses explicit half-extents on an unscaled entity, avoiding any ambiguity
    // about how primitive render scale is propagated into Ammo.
    box(root, 'blacksite-floor', new Vec3(18, 0.4, 64), new Vec3(0, -0.2, -10), floor, false);

    const floorCollider = new Entity('blacksite-floor-collider');
    floorCollider.setLocalPosition(0, -0.2, -10);
    root.addChild(floorCollider);
    floorCollider.addComponent('collision', {
        type: 'box',
        halfExtents: new Vec3(9, 0.2, 32)
    });
    floorCollider.addComponent('rigidbody', { type: 'static' });
    box(root, 'west-perimeter', new Vec3(0.35, 3.6, 64), new Vec3(-9, 1.6, -10), wall);
    box(root, 'east-perimeter', new Vec3(0.35, 3.6, 64), new Vec3(9, 1.6, -10), wall);
    box(root, 'south-perimeter', new Vec3(18, 3.6, 0.35), new Vec3(0, 1.6, 22), wall);
    box(root, 'north-perimeter', new Vec3(18, 3.6, 0.35), new Vec3(0, 1.6, -42), wall);

    // Zone dividers leave a six-metre central passage between each section.
    for (const [index, z] of [7, -7, -21, -34].entries()) {
        box(root, `divider-${index}-west`, new Vec3(5.8, 3.2, 0.3), new Vec3(-6.1, 1.4, z), wall);
        box(root, `divider-${index}-east`, new Vec3(5.8, 3.2, 0.3), new Vec3(6.1, 1.4, z), wall);
        box(root, `door-header-${index}`, new Vec3(6.4, 0.42, 0.38), new Vec3(0, 2.95, z), trim);
    }

    // Administration: offset desk cover and structural columns.
    box(root, 'admin-counter', new Vec3(4.2, 1.05, 0.75), new Vec3(-5.5, 0.525, 1.2), cover);
    box(root, 'admin-column-a', new Vec3(0.7, 3.2, 0.7), new Vec3(5.2, 1.4, 3.2), darkWall);
    box(root, 'admin-column-b', new Vec3(0.7, 3.2, 0.7), new Vec3(-5.2, 1.4, -3.5), darkWall);
    box(root, 'admin-security-desk', new Vec3(2.6, 0.95, 1.1), new Vec3(5.8, 0.475, -2.2), cover);

    // Research laboratory: benches, equipment blocks and a central divider.
    box(root, 'lab-bench-west', new Vec3(4.4, 0.95, 1.1), new Vec3(-6.1, 0.475, -11.2), cover);
    box(root, 'lab-bench-east', new Vec3(4.4, 0.95, 1.1), new Vec3(6.1, 0.475, -15.8), cover);
    box(root, 'lab-equipment-a', new Vec3(1.2, 1.8, 1.2), new Vec3(-4.5, 0.9, -16.5), darkWall);
    box(root, 'lab-equipment-b', new Vec3(1.2, 1.8, 1.2), new Vec3(4.5, 0.9, -10.5), darkWall);

    // Underground operations: staggered heavy cover creates two routes.
    box(root, 'operations-cover-a', new Vec3(2.8, 1.25, 1.1), new Vec3(-5.6, 0.625, -25.5), cover);
    box(root, 'operations-cover-b', new Vec3(2.8, 1.25, 1.1), new Vec3(5.6, 0.625, -29.5), cover);
    box(root, 'operations-pillar-a', new Vec3(0.85, 3.2, 0.85), new Vec3(-3.8, 1.4, -27.5), darkWall);
    box(root, 'operations-pillar-b', new Vec3(0.85, 3.2, 0.85), new Vec3(3.8, 1.4, -24.5), darkWall);

    // Containment: reinforced-looking cells flank a clear central firing lane.
    box(root, 'containment-cell-west', new Vec3(3.5, 2.2, 2.1), new Vec3(-6.6, 1.1, -38.2), darkWall);
    box(root, 'containment-cell-east', new Vec3(3.5, 2.2, 2.1), new Vec3(6.6, 1.1, -38.2), darkWall);
    box(root, 'containment-warning-stripe-west', new Vec3(3.5, 0.12, 0.16), new Vec3(-6.6, 2.28, -37.1), trim);
    box(root, 'containment-warning-stripe-east', new Vec3(3.5, 0.12, 0.16), new Vec3(6.6, 2.28, -37.1), trim);

    // Low cover blocks in the main route provide a few deliberate sightline breaks.
    box(root, 'corridor-cover-west', new Vec3(1.4, 0.9, 1.4), new Vec3(-2.25, 0.45, -17.5), cover);
    box(root, 'corridor-cover-east', new Vec3(1.4, 0.9, 1.4), new Vec3(2.25, 0.45, -31.5), cover);

    // Three static, damageable silhouettes at the end of the containment lane.
    const targets: EnvironmentTarget[] = [];
    for (const [index, x] of [-4, 0, 4].entries()) {
        const entity = box(
            root,
            `blacksite-target-${index + 1}`,
            new Vec3(0.72, 1.65, 0.28),
            new Vec3(x, 0.825, -36.1),
            targetSurface
        );
        entity.tags.add('shootable-target');
        targets.push({
            entity,
            health: new CombatTarget(`blacksite-target-${index + 1}`, 100),
            respawnAt: 0
        });
    }

    // Roof slabs over the side rooms give the blockout a bunker silhouette;
    // the central route remains open so the player can orient themselves.
    for (const [index, z] of [14, 0, -14, -28, -38].entries()) {
        box(root, `west-roof-${index}`, new Vec3(5.6, 0.22, 9.5), new Vec3(-6.1, 3.35, z), darkWall, false);
        box(root, `east-roof-${index}`, new Vec3(5.6, 0.22, 9.5), new Vec3(6.1, 3.35, z), darkWall, false);
    }

    return {
        root,
        spawn: new Vec3(0, 0, 17),
        targets,
        update(now: number) {
            for (const target of targets) {
                if (target.respawnAt > 0 && now >= target.respawnAt) {
                    target.health.reset();
                    target.entity.enabled = true;
                    target.respawnAt = 0;
                }
            }
        }
    };
}
