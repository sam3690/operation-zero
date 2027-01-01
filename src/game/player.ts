import type { Entity } from 'playcanvas';
import { FirstPersonController } from 'playcanvas/scripts/esm/first-person-controller.mjs';

export type PlayerRig = {
    player: Entity;
    camera: Entity;
    attachController(): void;
    destroy(): void;
};

export function createPlayerRig(player: Entity, camera: Entity): PlayerRig {
    const attachController = () => {
        player.script?.destroy('firstPersonController');
        camera.setLocalEulerAngles(0, 0, 0);
        player.script!.create(FirstPersonController, {
            properties: {
                camera,
                jumpForce: 650,
                speedGround: 5.5
            }
        });
    };

    if (!player.script) player.addComponent('script');
    attachController();

    return {
        player,
        camera,
        attachController,
        destroy: () => player.script?.destroy('firstPersonController')
    };
}
