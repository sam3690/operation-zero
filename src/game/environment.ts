import { Color, Entity, StandardMaterial, Vec3 } from 'playcanvas';

import { CombatTarget } from './combat';

export type EnvironmentTarget = {
    entity: Entity;
    health: CombatTarget;
    respawnAt: number;
};

export type TerminalSite = {
    id: 'A' | 'B' | 'C';
    label: string;
    position: Vec3;
    entity: Entity;
};

export type EnvironmentInstance = {
    root: Entity;
    spawn: Vec3;
    targets: EnvironmentTarget[];
    terminalSites: TerminalSite[];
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
    // Attach before creating physics components so PlayCanvas registers each
    // static body in the active rigidbody system with its final hierarchy.
    parent.addChild(entity);
    if (collidable) {
        // PlayCanvas primitive collision shapes do not inherit entity scale.
        // Define half-extents explicitly to match the visible box dimensions.
        entity.addComponent('collision', {
            type: 'box',
            halfExtents: new Vec3(size.x / 2, size.y / 2, size.z / 2)
        });
        entity.addComponent('rigidbody', { type: 'static' });
    }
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

    // Each bulkhead has three routes: a broad central approach and two
    // narrower wing passages. Alternating central cover prevents one long,
    // dominant sightline while the side passages enable defender rotations.
    const bulkheads = [
        { z: 7, center: -1.8 },
        { z: -7, center: 1.8 },
        { z: -21, center: -1.8 },
        { z: -34, center: 1.8 }
    ];
    for (const [index, bulkhead] of bulkheads.entries()) {
        const openings = [
            { left: -7.6, right: -5.8, name: 'west' },
            { left: bulkhead.center - 1.8, right: bulkhead.center + 1.8, name: 'central' },
            { left: 5.8, right: 7.6, name: 'east' }
        ];
        const segments: Array<{ left: number; right: number }> = [];
        let cursor = -9;
        for (const opening of openings) {
            segments.push({ left: cursor, right: opening.left });
            cursor = opening.right;
        }
        segments.push({ left: cursor, right: 9 });
        for (const [segmentIndex, segment] of segments.entries()) {
            const width = segment.right - segment.left;
            if (width < 0.2) continue;
            box(root, `bulkhead-${index}-segment-${segmentIndex}`,
                new Vec3(width, 3.2, 0.3),
                new Vec3((segment.left + segment.right) / 2, 1.4, bulkhead.z), wall);
        }
        box(root, `bulkhead-header-${index}`, new Vec3(3.6, 0.42, 0.38),
            new Vec3(bulkhead.center, 2.95, bulkhead.z), trim);
        // Short reinforced jambs make the narrower side passages readable
        // without closing them or creating a full-height choke point.
        for (const [sideIndex, x] of [-6.7, 6.7].entries()) {
            box(root, `bulkhead-${index}-${sideIndex === 0 ? 'west' : 'east'}-jamb`,
                new Vec3(0.22, 2.5, 0.55), new Vec3(x, 1.25, bulkhead.z), darkWall);
        }
    }

    // Alternating low barricades sit just beyond selected doorways. They break
    // cross-map sightlines but leave room to swing around either side.
    for (const [index, item] of [
        { x: -3.8, z: 3.2 },
        { x: 3.8, z: -10.2 },
        { x: -3.8, z: -24.2 },
        { x: 3.8, z: -37.2 }
    ].entries()) {
        box(root, `route-barricade-${index}`, new Vec3(1.8, 1.05, 0.8),
            new Vec3(item.x, 0.525, item.z), cover);
    }

    // Cross-links between the side wings create loops and flank routes.
    // The short wall segments leave doorways at opposite ends on alternating wings.
    for (const [index, z] of [14, 0, -14, -28, -38].entries()) {
        const westDoorAtNorth = index % 2 === 0;
        const eastDoorAtNorth = !westDoorAtNorth;
        if (!westDoorAtNorth) {
            box(root, `west-wing-crosswall-${index}-north`, new Vec3(5.6, 3.1, 0.28),
                new Vec3(-6.1, 1.35, z - 2.2), wall);
        } else {
            box(root, `west-wing-crosswall-${index}-south`, new Vec3(5.6, 3.1, 0.28),
                new Vec3(-6.1, 1.35, z + 2.2), wall);
        }
        if (!eastDoorAtNorth) {
            box(root, `east-wing-crosswall-${index}-north`, new Vec3(5.6, 3.1, 0.28),
                new Vec3(6.1, 1.35, z - 2.2), wall);
        } else {
            box(root, `east-wing-crosswall-${index}-south`, new Vec3(5.6, 3.1, 0.28),
                new Vec3(6.1, 1.35, z + 2.2), wall);
        }
    }

    // Service junction screens shape two cross-map rotations. They sit away
    // from the three bulkhead lanes, so they break aim lines without sealing routes.
    box(root, 'service-junction-west-screen', new Vec3(2.8, 2.8, 0.3), new Vec3(-1.8, 1.2, -14), darkWall);
    box(root, 'service-junction-east-screen', new Vec3(2.8, 2.8, 0.3), new Vec3(1.8, 1.2, -28), darkWall);
    box(root, 'west-rotation-cover', new Vec3(1.2, 1.35, 2.4), new Vec3(-7.5, 0.675, -19), cover);
    box(root, 'east-rotation-cover', new Vec3(1.2, 1.35, 2.4), new Vec3(7.5, 0.675, -8), cover);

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

    // Three candidate Data Breach rooms. The round system will activate only
    // one site per round; the other two remain physical parts of the map.
    const terminalSurface = material('#293b46');
    const terminalScreen = material('#4b8790');
    const terminalAccent = material('#d0a34f');
    const terminalSites: TerminalSite[] = [];
    const siteDefinitions: Array<{ id: 'A' | 'B' | 'C'; label: string; position: Vec3 }> = [
        { id: 'A', label: 'ADMINISTRATION', position: new Vec3(-5.8, 0, -1.8) },
        { id: 'B', label: 'RESEARCH LAB', position: new Vec3(0, 0, -12.5) },
        { id: 'C', label: 'OPERATIONS', position: new Vec3(0, 0, -24.2) }
    ];
    for (const site of siteDefinitions) {
        const consoleRoot = new Entity(`blacksite-terminal-site-${site.id}`);
        consoleRoot.setLocalPosition(site.position);
        root.addChild(consoleRoot);
        box(consoleRoot, `terminal-${site.id}-pedestal`, new Vec3(1.5, 1.05, 0.85),
            new Vec3(0, 0.525, 0), terminalSurface);
        box(consoleRoot, `terminal-${site.id}-screen`, new Vec3(1.12, 0.62, 0.08),
            new Vec3(0, 1.35, -0.18), terminalScreen, false);
        box(consoleRoot, `terminal-${site.id}-status-strip`, new Vec3(1.2, 0.07, 0.1),
            new Vec3(0, 1.04, -0.43), terminalAccent, false);
        terminalSites.push({ id: site.id, label: site.label, position: site.position.clone(), entity: consoleRoot });
    }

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
        terminalSites,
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
