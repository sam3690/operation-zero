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
                // The controller remains responsible for pointer-locked camera look.
                // Keyboard movement and jumping are handled through AppBase#keyboard.
                speedGround: 0,
                speedAir: 0,
                jumpForce: 0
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
