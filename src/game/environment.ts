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
 * BLACKSITE wide-footprint greybox. Three distinct objective wings sit around
 * a shared central operations hub, with perimeter and interior rotations.
 * All structures are primitive, collidable geometry for rapid playtesting.
 */
export function createEnvironment(parent: Entity): EnvironmentInstance {
    const root = new Entity('BLACKSITE | tactical facility');
    parent.addChild(root);

    const floor = material('#343b42');
    const wall = material('#56616a');
    const darkWall = material('#303a43');
    const trim = material('#c08a3e');
    const cover = material('#68747b');
    const targetSurface = material('#aab4b8');
    const terminalSurface = material('#293b46');
    const terminalScreen = material('#4b8790');
    const terminalAccent = material('#d0a34f');

    // A broad 56 x 48 metre footprint replaces the old 18 x 64 corridor.
    box(root, 'blacksite-floor', new Vec3(56, 0.4, 48), new Vec3(0, -0.2, 0), floor, false);
    const floorCollider = new Entity('blacksite-floor-collider');
    floorCollider.setLocalPosition(0, -0.2, 0);
    root.addChild(floorCollider);
    floorCollider.addComponent('collision', { type: 'box', halfExtents: new Vec3(28, 0.2, 24) });
    floorCollider.addComponent('rigidbody', { type: 'static' });

    // Outer retaining walls. Entrances are deliberate gaps in the inner walls,
    // not narrow doors at the end of a single corridor.
    box(root, 'perimeter-west', new Vec3(0.4, 4.2, 48), new Vec3(-28, 1.9, 0), wall);
    box(root, 'perimeter-east', new Vec3(0.4, 4.2, 48), new Vec3(28, 1.9, 0), wall);
    box(root, 'perimeter-north-west', new Vec3(22, 4.2, 0.4), new Vec3(-17, 1.9, -24), wall);
    box(root, 'perimeter-north-east', new Vec3(22, 4.2, 0.4), new Vec3(17, 1.9, -24), wall);
    box(root, 'perimeter-south-west', new Vec3(20, 4.2, 0.4), new Vec3(-18, 1.9, 24), wall);
    box(root, 'perimeter-south-east', new Vec3(20, 4.2, 0.4), new Vec3(18, 1.9, 24), wall);

    // Three substantial wings: administration (west), research (north),
    // and operations (east). Their partial walls leave multiple approaches.
    // West wing room envelope.
    box(root, 'admin-north-wall', new Vec3(17, 3.8, 0.35), new Vec3(-18.5, 1.7, -13), wall);
    box(root, 'admin-south-wall', new Vec3(17, 3.8, 0.35), new Vec3(-18.5, 1.7, 13), wall);
    box(root, 'admin-west-wall', new Vec3(0.35, 3.8, 26), new Vec3(-27, 1.7, 0), wall);
    box(root, 'admin-east-upper', new Vec3(0.35, 3.8, 7), new Vec3(-10, 1.7, -9.5), wall);
    box(root, 'admin-east-lower', new Vec3(0.35, 3.8, 7), new Vec3(-10, 1.7, 9.5), wall);

    // North research wing, open at both lower corners and through its hub entry.
    box(root, 'research-north-wall-west', new Vec3(15, 3.8, 0.35), new Vec3(-20.5, 1.7, -19), wall);
    box(root, 'research-north-wall-east', new Vec3(15, 3.8, 0.35), new Vec3(20.5, 1.7, -19), wall);
    box(root, 'research-west-wall', new Vec3(0.35, 3.8, 10), new Vec3(-13, 1.7, -14), wall);
    box(root, 'research-east-wall', new Vec3(0.35, 3.8, 10), new Vec3(13, 1.7, -14), wall);

    // East operations wing mirrors the west wing but uses a different entry rhythm.
    box(root, 'operations-north-wall', new Vec3(17, 3.8, 0.35), new Vec3(18.5, 1.7, -13), wall);
    box(root, 'operations-south-wall', new Vec3(17, 3.8, 0.35), new Vec3(18.5, 1.7, 13), wall);
    box(root, 'operations-east-wall', new Vec3(0.35, 3.8, 26), new Vec3(27, 1.7, 0), wall);
    box(root, 'operations-west-upper', new Vec3(0.35, 3.8, 7), new Vec3(10, 1.7, -9.5), wall);
    box(root, 'operations-west-lower', new Vec3(0.35, 3.8, 7), new Vec3(10, 1.7, 9.5), wall);

    // Central operations hub and its side passages connect all three wings.
    box(root, 'hub-north-screen-west', new Vec3(8, 3.2, 0.35), new Vec3(-4, 1.4, -8), darkWall);
    box(root, 'hub-north-screen-east', new Vec3(8, 3.2, 0.35), new Vec3(4, 1.4, -8), darkWall);
    box(root, 'hub-south-screen-west', new Vec3(8, 3.2, 0.35), new Vec3(-4, 1.4, 8), darkWall);
    box(root, 'hub-south-screen-east', new Vec3(8, 3.2, 0.35), new Vec3(4, 1.4, 8), darkWall);
    box(root, 'hub-cover-west', new Vec3(2.2, 1.15, 2.2), new Vec3(-4.8, 0.575, 0), cover);
    box(root, 'hub-cover-east', new Vec3(2.2, 1.15, 2.2), new Vec3(4.8, 0.575, 0), cover);

    // Internal partitions and cover make the wings playable rooms, not empty boxes.
    box(root, 'admin-records-partition', new Vec3(0.3, 2.8, 10), new Vec3(-20, 1.2, 0), darkWall);
    box(root, 'admin-desk', new Vec3(5.2, 1.05, 1.2), new Vec3(-23, 0.525, -6), cover);
    box(root, 'admin-counter', new Vec3(4.2, 1.0, 1.0), new Vec3(-16, 0.5, 7), cover);
    box(root, 'admin-column', new Vec3(0.9, 3.4, 0.9), new Vec3(-13, 1.5, -5), darkWall);

    box(root, 'research-lab-divider', new Vec3(18, 2.8, 0.3), new Vec3(0, 1.2, -14), darkWall);
    box(root, 'research-bench-west', new Vec3(5.5, 1.0, 1.2), new Vec3(-7, 0.5, -17), cover);
    box(root, 'research-bench-east', new Vec3(5.5, 1.0, 1.2), new Vec3(7, 0.5, -11), cover);
    box(root, 'research-equipment-west', new Vec3(1.5, 2.0, 1.5), new Vec3(-9, 1, -7), darkWall);
    box(root, 'research-equipment-east', new Vec3(1.5, 2.0, 1.5), new Vec3(9, 1, -17), darkWall);

    box(root, 'operations-divider', new Vec3(0.3, 2.8, 14), new Vec3(20, 1.2, 0), darkWall);
    box(root, 'operations-console-cover', new Vec3(5.2, 1.0, 1.2), new Vec3(23, 0.5, -6), cover);
    box(root, 'operations-generator-cover', new Vec3(4.5, 1.25, 1.5), new Vec3(16, 0.625, 7), cover);
    box(root, 'operations-pillar', new Vec3(0.9, 3.4, 0.9), new Vec3(13, 1.5, -5), darkWall);

    // Outer rotation routes run behind the three objective wings.
    box(root, 'west-outer-route-cover', new Vec3(1.2, 1.25, 4.5), new Vec3(-26, 0.625, -15), cover);
    box(root, 'east-outer-route-cover', new Vec3(1.2, 1.25, 4.5), new Vec3(26, 0.625, 15), cover);
    box(root, 'south-approach-barricade-west', new Vec3(5, 1.0, 1.0), new Vec3(-11, 0.5, 19), cover);
    box(root, 'south-approach-barricade-east', new Vec3(5, 1.0, 1.0), new Vec3(11, 0.5, 19), cover);

    const terminalSites: TerminalSite[] = [];
    const siteDefinitions: Array<{ id: 'A' | 'B' | 'C'; label: string; position: Vec3 }> = [
        { id: 'A', label: 'ADMINISTRATION', position: new Vec3(-20, 0, 0) },
        { id: 'B', label: 'RESEARCH LAB', position: new Vec3(0, 0, -15.5) },
        { id: 'C', label: 'OPERATIONS', position: new Vec3(20, 0, 0) }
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

    // Training targets are placed in a separate firing bay, away from objective rooms.
    const targets: EnvironmentTarget[] = [];
    for (const [index, x] of [-4, 0, 4].entries()) {
        const entity = box(root, `blacksite-target-${index + 1}`, new Vec3(0.72, 1.65, 0.28),
            new Vec3(x, 0.825, -21.5), targetSurface);
        entity.tags.add('shootable-target');
        targets.push({ entity, health: new CombatTarget(`blacksite-target-${index + 1}`, 100), respawnAt: 0 });
    }

    // Roofs mark enclosed wings while leaving the central hub open for orientation.
    box(root, 'admin-roof', new Vec3(17, 0.22, 26), new Vec3(-18.5, 4.0, 0), darkWall, false);
    box(root, 'research-roof', new Vec3(26, 0.22, 10), new Vec3(0, 4.0, -14), darkWall, false);
    box(root, 'operations-roof', new Vec3(17, 0.22, 26), new Vec3(18.5, 4.0, 0), darkWall, false);

    return {
        root,
        spawn: new Vec3(0, 0, 20),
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
