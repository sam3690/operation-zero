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
    defenderSpawn: Vec3;
    targets: EnvironmentTarget[];
    terminalSites: TerminalSite[];
    update(now: number): void;
};

function material(hex: string): StandardMaterial {
    const surface = new StandardMaterial();
    surface.diffuse = new Color().fromString(hex);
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
    parent.addChild(entity);
    if (collidable) {
        entity.addComponent('collision', {
            type: 'box',
            halfExtents: new Vec3(size.x / 2, size.y / 2, size.z / 2)
        });
        entity.addComponent('rigidbody', { type: 'static' });
    }
    return entity;
}

/**
 * BLACKSITE: wide, irregular multi-wing facility greybox.
 * Footprint: 176 x 136 metres. The north/south spine links three broad
 * objective compounds through lateral courtyards, service corridors and
 * outer rotations. Roofs are omitted until visibility and lighting are tested.
 */
export function createEnvironment(parent: Entity): EnvironmentInstance {
    const root = new Entity('BLACKSITE | wide tactical facility');
    parent.addChild(root);

    const floor = material('#343b42');
    const wall = material('#56616a');
    const darkWall = material('#303a43');
    const cover = material('#68747b');
    const trim = material('#c08a3e');
    const terminalSurface = material('#293b46');
    const terminalScreen = material('#4b8790');
    const terminalAccent = material('#d0a34f');
    const targetSurface = material('#aab4b8');

    // Broad ground plane; collider dimensions exactly match the visible floor.
    box(root, 'blacksite-floor', new Vec3(176, 0.4, 136), new Vec3(0, -0.2, 0), floor, false);
    const floorCollider = new Entity('blacksite-floor-collider');
    floorCollider.setLocalPosition(0, -0.2, 0);
    root.addChild(floorCollider);
    floorCollider.addComponent('collision', {
        type: 'box',
        halfExtents: new Vec3(88, 0.2, 68)
    });
    floorCollider.addComponent('rigidbody', { type: 'static' });

    // Broken, stepped perimeter rather than a single square arena wall.
    box(root, 'boundary-west-north', new Vec3(0.5, 5, 48), new Vec3(-88, 2.3, -44), wall);
    box(root, 'boundary-west-south', new Vec3(0.5, 5, 48), new Vec3(-88, 2.3, 44), wall);
    box(root, 'boundary-east-north', new Vec3(0.5, 5, 48), new Vec3(88, 2.3, -44), wall);
    box(root, 'boundary-east-south', new Vec3(0.5, 5, 48), new Vec3(88, 2.3, 44), wall);
    box(root, 'boundary-north-west', new Vec3(62, 5, 0.5), new Vec3(-57, 2.3, -68), wall);
    box(root, 'boundary-north-east', new Vec3(62, 5, 0.5), new Vec3(57, 2.3, -68), wall);
    box(root, 'boundary-south-west', new Vec3(62, 5, 0.5), new Vec3(-57, 2.3, 68), wall);
    box(root, 'boundary-south-east', new Vec3(62, 5, 0.5), new Vec3(57, 2.3, 68), wall);

    // Three large facility blocks span the width of the site. Each has
    // multiple entries, offset internal partitions and close-range cover.
    const sites = [
        { id: 'A', label: 'ADMINISTRATION', x: -52 },
        { id: 'B', label: 'RESEARCH LAB', x: 0 },
        { id: 'C', label: 'OPERATIONS', x: 52 }
    ] as const;

    for (const site of sites) {
        const x = site.x;
        const p = site.label.toLowerCase().replaceAll(' ', '-');
        // Each wing is approximately 36 x 34m, with two broad openings
        // on both long faces and offset side-door openings.
        box(root, `${p}-north-west`, new Vec3(12, 4.4, 0.5), new Vec3(x - 12, 2, -20), wall);
        box(root, `${p}-north-east`, new Vec3(12, 4.4, 0.5), new Vec3(x + 12, 2, -20), wall);
        box(root, `${p}-south-west`, new Vec3(10, 4.4, 0.5), new Vec3(x - 13, 2, 20), wall);
        box(root, `${p}-south-east`, new Vec3(10, 4.4, 0.5), new Vec3(x + 13, 2, 20), wall);
        box(root, `${p}-west-upper`, new Vec3(0.5, 4.4, 13), new Vec3(x - 18, 2, -13.5), wall);
        box(root, `${p}-west-lower`, new Vec3(0.5, 4.4, 9), new Vec3(x - 18, 2, 15.5), wall);
        box(root, `${p}-east-upper`, new Vec3(0.5, 4.4, 9), new Vec3(x + 18, 2, -15.5), wall);
        box(root, `${p}-east-lower`, new Vec3(0.5, 4.4, 13), new Vec3(x + 18, 2, 13.5), wall);

        // Internal room divisions are deliberately discontinuous, so players
        // can clear rooms and rotate through the compound rather than hit dead ends.
        box(root, `${p}-records-partition`, new Vec3(0.5, 3.2, 12), new Vec3(x - 7, 1.4, -2), darkWall);
        box(root, `${p}-inner-crosswall-west`, new Vec3(10, 3.2, 0.5), new Vec3(x - 13, 1.4, 8), darkWall);
        box(root, `${p}-inner-crosswall-east`, new Vec3(8, 3.2, 0.5), new Vec3(x + 14, 1.4, -8), darkWall);
        box(root, `${p}-equipment-block`, new Vec3(3, 2.4, 3), new Vec3(x + 8, 1.2, 3), darkWall);
        box(root, `${p}-workbench-north`, new Vec3(7, 1.1, 1.6), new Vec3(x - 1, 0.55, -13), cover);
        box(root, `${p}-workbench-south`, new Vec3(6, 1.1, 1.6), new Vec3(x + 8, 0.55, 13), cover);
        box(root, `${p}-security-pillar`, new Vec3(1.2, 3.6, 1.2), new Vec3(x - 13, 1.8, -10), darkWall);
    }

    // Lateral courtyards between compounds: broad enough for long-range
    // engagements, with staggered hard cover and several crossing options.
    for (const x of [-26, 26]) {
        box(root, `courtyard-${x}-north-screen`, new Vec3(10, 2.8, 0.5), new Vec3(x, 1.2, -29), darkWall);
        box(root, `courtyard-${x}-south-screen`, new Vec3(10, 2.8, 0.5), new Vec3(x, 1.2, 29), darkWall);
        box(root, `courtyard-${x}-cover-a`, new Vec3(5, 1.25, 1.5), new Vec3(x - 7, 0.625, -4), cover);
        box(root, `courtyard-${x}-cover-b`, new Vec3(1.5, 1.25, 6), new Vec3(x + 7, 0.625, 8), cover);
    }

    // Central spine and cross-links. Staggered walls create alternating
    // long sightlines and close-quarters transitions.
    box(root, 'spine-north-west-wall', new Vec3(0.5, 4, 20), new Vec3(-9, 1.8, -47), wall);
    box(root, 'spine-north-east-wall', new Vec3(0.5, 4, 20), new Vec3(9, 1.8, -47), wall);
    box(root, 'spine-south-west-wall', new Vec3(0.5, 4, 20), new Vec3(-9, 1.8, 47), wall);
    box(root, 'spine-south-east-wall', new Vec3(0.5, 4, 20), new Vec3(9, 1.8, 47), wall);
    box(root, 'spine-mid-cover-west', new Vec3(5, 1.4, 2), new Vec3(-4, 0.7, -36), cover);
    box(root, 'spine-mid-cover-east', new Vec3(5, 1.4, 2), new Vec3(4, 0.7, 36), cover);

    // Outer west/east service routes run almost the full map length and
    // connect into each cross-corridor at staggered positions.
    for (const z of [-36, 0, 36]) {
        box(root, `west-service-gate-${z}`, new Vec3(0.5, 3.6, 9), new Vec3(-72, 1.6, z), darkWall);
        box(root, `east-service-gate-${z}`, new Vec3(0.5, 3.6, 9), new Vec3(72, 1.6, z), darkWall);
    }
    box(root, 'west-service-cover-north', new Vec3(2, 1.35, 7), new Vec3(-80, 0.675, -22), cover);
    box(root, 'west-service-cover-south', new Vec3(2, 1.35, 7), new Vec3(-80, 0.675, 22), cover);
    box(root, 'east-service-cover-north', new Vec3(2, 1.35, 7), new Vec3(80, 0.675, -22), cover);
    box(root, 'east-service-cover-south', new Vec3(2, 1.35, 7), new Vec3(80, 0.675, 22), cover);

    // Side annexes break the silhouette and provide alternate room-clearing
    // routes; the whole map is intentionally not a repeated rectangular grid.
    box(root, 'west-annex-north-wall', new Vec3(22, 4, 0.5), new Vec3(-66, 1.8, -48), wall);
    box(root, 'west-annex-east-wall', new Vec3(0.5, 4, 16), new Vec3(-55, 1.8, -40), wall);
    box(root, 'west-annex-cover', new Vec3(7, 1.3, 2), new Vec3(-69, 0.65, -34), cover);
    box(root, 'east-annex-south-wall', new Vec3(22, 4, 0.5), new Vec3(66, 1.8, 48), wall);
    box(root, 'east-annex-west-wall', new Vec3(0.5, 4, 16), new Vec3(55, 1.8, 40), wall);
    box(root, 'east-annex-cover', new Vec3(7, 1.3, 2), new Vec3(69, 0.65, 34), cover);

    // Spawn compounds sit at opposite ends of the central spine. Both have
    // three exits into the outer rotations and central approach lanes.
    box(root, 'south-spawn-back-wall', new Vec3(34, 4.4, 0.5), new Vec3(0, 2, 62), wall);
    box(root, 'south-spawn-cover-west', new Vec3(7, 1.35, 2), new Vec3(-15, 0.675, 54), cover);
    box(root, 'south-spawn-cover-east', new Vec3(7, 1.35, 2), new Vec3(15, 0.675, 54), cover);
    box(root, 'south-spawn-checkpoint-west', new Vec3(0.5, 3.2, 8), new Vec3(-22, 1.4, 48), darkWall);
    box(root, 'south-spawn-checkpoint-east', new Vec3(0.5, 3.2, 8), new Vec3(22, 1.4, 48), darkWall);
    box(root, 'north-spawn-back-wall', new Vec3(34, 4.4, 0.5), new Vec3(0, 2, -62), wall);
    box(root, 'north-spawn-cover-west', new Vec3(7, 1.35, 2), new Vec3(-15, 0.675, -54), cover);
    box(root, 'north-spawn-cover-east', new Vec3(7, 1.35, 2), new Vec3(15, 0.675, -54), cover);
    box(root, 'north-spawn-checkpoint-west', new Vec3(0.5, 3.2, 8), new Vec3(-22, 1.4, -48), darkWall);
    box(root, 'north-spawn-checkpoint-east', new Vec3(0.5, 3.2, 8), new Vec3(22, 1.4, -48), darkWall);

    // Candidate intelligence terminals are now in separate compounds.
    const terminalSites: TerminalSite[] = sites.map((site) => {
        const consoleRoot = new Entity(`blacksite-terminal-site-${site.id}`);
        consoleRoot.setLocalPosition(site.x, 0, 0);
        root.addChild(consoleRoot);
        box(consoleRoot, `terminal-${site.id}-pedestal`, new Vec3(1.8, 1.1, 1),
            new Vec3(0, 0.55, 0), terminalSurface);
        box(consoleRoot, `terminal-${site.id}-screen`, new Vec3(1.2, 0.7, 0.08),
            new Vec3(0, 1.4, -0.22), terminalScreen, false);
        box(consoleRoot, `terminal-${site.id}-status`, new Vec3(0.8, 0.08, 0.1),
            new Vec3(0, 1.03, -0.55), terminalAccent, false);
        box(root, `site-${site.id}-entry-marker`, new Vec3(6, 0.18, 0.4),
            new Vec3(site.x, 3.15, -22), trim, false);
        return {
            id: site.id,
            label: site.label,
            position: new Vec3(site.x, 0, 0),
            entity: consoleRoot
        };
    });

    // Existing practice targets remain south of the live combat lanes.
    const targets: EnvironmentTarget[] = [];
    for (const [index, x] of [-5, 0, 5].entries()) {
        const entity = box(root, `blacksite-target-${index + 1}`, new Vec3(0.72, 1.65, 0.28),
            new Vec3(x, 0.825, 32), targetSurface);
        entity.tags.add('shootable-target');
        targets.push({
            entity,
            health: new CombatTarget(`blacksite-target-${index + 1}`, 100),
            respawnAt: 0
        });
    }

    return {
        root,
        spawn: new Vec3(0, 0, 60),
        defenderSpawn: new Vec3(0, 0, -60),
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
