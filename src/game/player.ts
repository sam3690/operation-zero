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
                // PlayCanvas's controller handles keyboard movement, sprint and jump.
                // It reads input from the focused, pointer-locked game canvas.
                speedGround: 50,
                speedAir: 5,
                sprintMult: 1.5,
                jumpForce: 350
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
