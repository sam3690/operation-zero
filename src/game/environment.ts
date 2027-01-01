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
    /** Current local player deployment point (south approach). */
    spawn: Vec3;
    /** Planned opposing deployment point; used when team spawning is implemented. */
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
 * BLACKSITE first-pass competitive greybox.
 *
 * The playable footprint is 120 x 104 metres. Three separated facility
 * compounds occupy the middle band, with north/south deployment zones and
 * west, centre and east rotations. Geometry deliberately stays low and open
 * in this pass: no roof slabs that hide the player's view or create a black
 * ceiling in the current prototype.
 */
export function createEnvironment(parent: Entity): EnvironmentInstance {
    const root = new Entity('BLACKSITE | wide tactical facility');
    parent.addChild(root);

    const floor = material('#343b42');
    const wall = material('#56616a');
    const darkWall = material('#303a43');
    const cover = material('#68747b');
    const accent = material('#c08a3e');
    const targetSurface = material('#aab4b8');
    const terminalSurface = material('#293b46');
    const terminalScreen = material('#4b8790');
    const terminalAccent = material('#d0a34f');

    // Main playable ground and its matching physics surface.
    box(root, 'blacksite-floor', new Vec3(120, 0.4, 104), new Vec3(0, -0.2, 0), floor, false);
    const floorCollider = new Entity('blacksite-floor-collider');
    floorCollider.setLocalPosition(0, -0.2, 0);
    root.addChild(floorCollider);
    floorCollider.addComponent('collision', {
        type: 'box',
        halfExtents: new Vec3(60, 0.2, 52)
    });
    floorCollider.addComponent('rigidbody', { type: 'static' });

    // Outer retaining walls. Wide gates remain at the north and south ends.
    box(root, 'perimeter-west', new Vec3(0.5, 5, 104), new Vec3(-60, 2.3, 0), wall);
    box(root, 'perimeter-east', new Vec3(0.5, 5, 104), new Vec3(60, 2.3, 0), wall);
    box(root, 'perimeter-north-west', new Vec3(48, 5, 0.5), new Vec3(-36, 2.3, -52), wall);
    box(root, 'perimeter-north-east', new Vec3(48, 5, 0.5), new Vec3(36, 2.3, -52), wall);
    box(root, 'perimeter-south-west', new Vec3(48, 5, 0.5), new Vec3(-36, 2.3, 52), wall);
    box(root, 'perimeter-south-east', new Vec3(48, 5, 0.5), new Vec3(36, 2.3, 52), wall);

    // Three distinct compounds. Each is enclosed enough to create room
    // clearing, but has broad north/south entries and lateral rotations.
    const facilityCentres = [
        { id: 'A', x: -34, label: 'ADMINISTRATION' },
        { id: 'B', x: 0, label: 'RESEARCH LAB' },
        { id: 'C', x: 34, label: 'OPERATIONS' }
    ] as const;

    for (const site of facilityCentres) {
        const x = site.x;
        const prefix = site.label.toLowerCase().replaceAll(' ', '-');

        // North and south walls are split to create broad 8m entrances.
        box(root, `${prefix}-north-west-wall`, new Vec3(9, 4.2, 0.45), new Vec3(x - 8.5, 1.9, -12), wall);
        box(root, `${prefix}-north-east-wall`, new Vec3(9, 4.2, 0.45), new Vec3(x + 8.5, 1.9, -12), wall);
        box(root, `${prefix}-south-west-wall`, new Vec3(9, 4.2, 0.45), new Vec3(x - 8.5, 1.9, 12), wall);
        box(root, `${prefix}-south-east-wall`, new Vec3(9, 4.2, 0.45), new Vec3(x + 8.5, 1.9, 12), wall);

        // Side walls are also split, preventing each compound from becoming
        // a sealed box while preserving readable entry/exit points.
        box(root, `${prefix}-west-north-wall`, new Vec3(0.45, 4.2, 8), new Vec3(x - 13, 1.9, -8), wall);
        box(root, `${prefix}-west-south-wall`, new Vec3(0.45, 4.2, 8), new Vec3(x - 13, 1.9, 8), wall);
        box(root, `${prefix}-east-north-wall`, new Vec3(0.45, 4.2, 8), new Vec3(x + 13, 1.9, -8), wall);
        box(root, `${prefix}-east-south-wall`, new Vec3(0.45, 4.2, 8), new Vec3(x + 13, 1.9, 8), wall);

        // Internal structures create distinct sightlines and close-range
        // clearing without blocking the main site entrances.
        box(root, `${prefix}-central-security-partition`, new Vec3(0.45, 3.1, 10), new Vec3(x - 5, 1.35, 0), darkWall);
        box(root, `${prefix}-north-cover`, new Vec3(6, 1.2, 1.5), new Vec3(x + 5, 0.6, -7), cover);
        box(root, `${prefix}-south-cover`, new Vec3(6, 1.2, 1.5), new Vec3(x - 5, 0.6, 7), cover);
        box(root, `${prefix}-equipment-block`, new Vec3(2, 2.2, 2), new Vec3(x + 8, 1.1, 1), darkWall);
        box(root, `${prefix}-support-column`, new Vec3(1.1, 3.6, 1.1), new Vec3(x - 9, 1.8, -5), darkWall);
    }

    // The three facilities are separated by open combat courtyards.
    // Mid-map barriers create broken sightlines and alternate crossings.
    box(root, 'west-courtyard-barricade-north', new Vec3(7, 1.25, 1.2), new Vec3(-17, 0.625, -23), cover);
    box(root, 'west-courtyard-barricade-south', new Vec3(7, 1.25, 1.2), new Vec3(-17, 0.625, 23), cover);
    box(root, 'east-courtyard-barricade-north', new Vec3(7, 1.25, 1.2), new Vec3(17, 0.625, -23), cover);
    box(root, 'east-courtyard-barricade-south', new Vec3(7, 1.25, 1.2), new Vec3(17, 0.625, 23), cover);

    // Three broad approach lanes. Their staggered security walls prevent
    // one uninterrupted spawn-to-spawn sightline.
    for (const x of [-42, 0, 42]) {
        box(root, `approach-${x}-north-checkpoint`, new Vec3(9, 3.2, 0.5), new Vec3(x, 1.45, -34), darkWall);
        box(root, `approach-${x}-south-checkpoint`, new Vec3(9, 3.2, 0.5), new Vec3(x, 1.45, 34), darkWall);
    }
    box(root, 'central-lane-cover-west', new Vec3(2, 1.4, 5), new Vec3(-5, 0.7, -24), cover);
    box(root, 'central-lane-cover-east', new Vec3(2, 1.4, 5), new Vec3(5, 0.7, 24), cover);
    box(root, 'west-rotation-cover', new Vec3(2, 1.4, 8), new Vec3(-52, 0.7, 0), cover);
    box(root, 'east-rotation-cover', new Vec3(2, 1.4, 8), new Vec3(52, 0.7, 0), cover);

    // Distinct spawn compounds at opposite ends. These are map geometry and
    // reference points only; team spawning/round logic will be implemented later.
    box(root, 'south-spawn-back-wall', new Vec3(28, 4, 0.5), new Vec3(0, 1.8, 47), wall);
    box(root, 'south-spawn-cover-left', new Vec3(5, 1.35, 2), new Vec3(-10, 0.675, 41), cover);
    box(root, 'south-spawn-cover-right', new Vec3(5, 1.35, 2), new Vec3(10, 0.675, 41), cover);
    box(root, 'north-spawn-back-wall', new Vec3(28, 4, 0.5), new Vec3(0, 1.8, -47), wall);
    box(root, 'north-spawn-cover-left', new Vec3(5, 1.35, 2), new Vec3(-10, 0.675, -41), cover);
    box(root, 'north-spawn-cover-right', new Vec3(5, 1.35, 2), new Vec3(10, 0.675, -41), cover);

    // Facility identity: large overhead identifiers and security markers.
    // These are deliberately simple greybox markers, not the final art pass.
    for (const [index, site] of facilityCentres.entries()) {
        box(root, `site-${site.id}-entry-marker`, new Vec3(5, 0.18, 0.35),
            new Vec3(site.x, 3.25, -14.5), accent, false);
        box(root, `site-${site.id}-security-console`, new Vec3(1.6, 1.1, 1),
            new Vec3(site.x, 0.55, 0), terminalSurface);
        box(root, `site-${site.id}-screen`, new Vec3(1.1, 0.65, 0.08),
            new Vec3(site.x, 1.35, -0.22), terminalScreen, false);
        box(root, `site-${site.id}-status-light`, new Vec3(0.7, 0.08, 0.1),
            new Vec3(site.x, 1.0, -0.55), terminalAccent, false);
        // A floor stripe gives each compound a clear visual boundary.
        box(root, `site-${site.id}-floor-stripe`, new Vec3(12, 0.06, 0.35),
            new Vec3(site.x, 0.025, 15), accent, false);
    }

    const terminalSites: TerminalSite[] = facilityCentres.map((site) => {
        const entity = root.findByName(`site-${site.id}-security-console`)!;
        return {
            id: site.id,
            label: site.label,
            position: new Vec3(site.x, 0, 0),
            entity
        };
    });

    // Existing firing targets retained in a dedicated southern practice bay.
    const targets: EnvironmentTarget[] = [];
    for (const [index, x] of [-5, 0, 5].entries()) {
        const entity = box(root, `blacksite-target-${index + 1}`, new Vec3(0.72, 1.65, 0.28),
            new Vec3(x, 0.825, 28), targetSurface);
        entity.tags.add('shootable-target');
        targets.push({
            entity,
            health: new CombatTarget(`blacksite-target-${index + 1}`, 100),
            respawnAt: 0
        });
    }

    return {
        root,
        // Keep the current player on the south side for this development build.
        spawn: new Vec3(0, 0, 48),
        defenderSpawn: new Vec3(0, 0, -48),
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
