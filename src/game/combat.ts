export type Damageable = {
    id: string;
    health: number;
    maxHealth: number;
    alive: boolean;
    takeDamage(amount: number): number;
};

/** Small, engine-independent health model for targets and future network entities. */
export class CombatTarget implements Damageable {
    health: number;
    readonly maxHealth: number;
    alive = true;
    readonly id: string;

    constructor(id: string, maxHealth = 100) {
        this.id = id;
        this.maxHealth = maxHealth;
        this.health = maxHealth;
    }

    takeDamage(amount: number): number {
        if (!this.alive || !Number.isFinite(amount) || amount <= 0) return this.health;
        this.health = Math.max(0, this.health - amount);
        this.alive = this.health > 0;
        return this.health;
    }

    reset(): void {
        this.health = this.maxHealth;
        this.alive = true;
    }
}

/**
 * Converts a validated hit into damage. Ray construction and collision queries belong
 * to the weapon adapter, so this system remains testable without a renderer or physics engine.
 */
export class CombatSystem {
    applyHit(target: Damageable, damage: number): { targetId: string; health: number; eliminated: boolean } {
        const health = target.takeDamage(damage);
        return { targetId: target.id, health, eliminated: !target.alive };
    }
}
