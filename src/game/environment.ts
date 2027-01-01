import type { Asset, Entity } from 'playcanvas';
import { Vec3 } from 'playcanvas';

export type EnvironmentInstance = {
    root: Entity;
    spawn: Vec3;
};

/**
 * Instantiates the current GLB and attaches a static collision body.
 * The supplied GLB is still the starter blockout; this loader is asset-agnostic
 * and expects optional nodes named collision and spawn.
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

    const spawnNode = root.findByName('spawn') as Entity | null;
    const spawn = spawnNode ? spawnNode.getPosition().clone() : new Vec3(0, 1, 0);

    return { root, spawn };
}
