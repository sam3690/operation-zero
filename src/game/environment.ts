import type { Asset, Entity } from 'playcanvas';
import { Vec3 } from 'playcanvas';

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

/**
 * Instantiates the current GLB and attaches a static collision body.
 * The starter GLB exposes its collectible diamond targets as nodes named
 * "orb-*". Each orb receives a small trigger collider so weapon raycasts can
 * hit it without making it physically block the player.
 */
export function createEnvironment(level: Asset<'container'>, parent: Entity): EnvironmentInstance {
    if (!level.resource) throw new Error('Environment asset is not ready.');

    const root = level.resource.instantiateRenderEntity();
    root.name = 'environment';
    parent.addChild(root);

    const collision = root.findByName('collision') as Entity | null;
    const visibleLevel = root.findByName('level') as Entity | null;
    const collider = collision ?? visibleLevel;

    if (!collider?.render?.asset) {
        root.destroy();
        throw new Error('Environment GLB must contain a render mesh named "collision" or "level".');
    }

    collider.addComponent('collision', {
        type: 'mesh',
        renderAsset: collider.render.asset
    });
    collider.addComponent('rigidbody', { type: 'static' });
    if (collision) collision.render!.enabled = false;

    // The original starter game identifies its five diamond collectibles by
    // the "orb-" node prefix. They are separate render entities, not part of
    // the large level collision mesh, so register each one as a raycast target.
    const orbs = root.find((node) => node.name.startsWith('orb-')) as Entity[];
    const targets: EnvironmentTarget[] = orbs.map((orb) => {
        orb.tags.add('shootable-target');
        if (!orb.collision) {
            orb.addComponent('collision', {
                type: 'sphere',
                radius: 0.55
            });
        }

        return {
            entity: orb,
            health: new CombatTarget(orb.name, 100),
            respawnAt: 0
        };
    });

    if (targets.length === 0) {
        console.warn('No orb-* targets were found in the level GLB.');
    } else {
        console.info(`Registered ${targets.length} shootable orb targets.`);
    }

    const spawnNode = root.findByName('spawn') as Entity | null;
    const spawn = spawnNode ? spawnNode.getPosition().clone() : new Vec3(0, 1, 0);

    return {
        root,
        spawn,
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
