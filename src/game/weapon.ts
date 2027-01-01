export type WeaponSnapshot = {
    name: string;
    magazine: number;
    reserve: number;
    reloading: boolean;
};

export type WeaponConfig = {
    name: string;
    magazineSize: number;
    reserve: number;
    fireIntervalMs: number;
    reloadDurationMs: number;
};

export const DEFAULT_WEAPON: WeaponConfig = {
    name: 'RIFLE',
    magazineSize: 30,
    reserve: 90,
    fireIntervalMs: 100,
    reloadDurationMs: 3033
};

/** Owns ammunition and fire/reload timing independently of input and hit detection. */
export class WeaponSystem {
    private magazine: number;
    private reserve: number;
    private lastShotAt = Number.NEGATIVE_INFINITY;
    private reloadEndsAt = 0;
    private reloadAmmoAt = 0;
    private ammoCommitted = false;
    private readonly listeners = new Set<(snapshot: WeaponSnapshot) => void>();
    private readonly config: WeaponConfig;

    constructor(config: WeaponConfig = DEFAULT_WEAPON) {
        this.config = config;
        this.magazine = config.magazineSize;
        this.reserve = config.reserve;
    }

    subscribe(listener: (snapshot: WeaponSnapshot) => void): () => void {
        this.listeners.add(listener);
        listener(this.snapshot());
        return () => this.listeners.delete(listener);
    }

    fire(now = performance.now()): boolean {
        if (this.reloading || this.magazine <= 0 || now - this.lastShotAt < this.config.fireIntervalMs) {
            return false;
        }
        this.lastShotAt = now;
        this.magazine--;
        this.emit();
        return true;
    }

    reload(
        durationMs = this.config.reloadDurationMs,
        ammoCommitDelayMs = durationMs,
        now = performance.now()
    ): boolean {
        if (this.reloading || this.magazine === this.config.magazineSize || this.reserve <= 0) return false;
        this.reloadEndsAt = now + durationMs;
        this.reloadAmmoAt = now + Math.min(ammoCommitDelayMs, durationMs);
        this.ammoCommitted = false;
        this.emit();
        return true;
    }

    update(now = performance.now()): void {
        if (!this.reloading) return;

        // Ammo enters the weapon when the replacement magazine is seated,
        // while firing remains locked until the complete reload animation ends.
        if (!this.ammoCommitted && now >= this.reloadAmmoAt) {
            const needed = this.config.magazineSize - this.magazine;
            const loaded = Math.min(needed, this.reserve);
            this.magazine += loaded;
            this.reserve -= loaded;
            this.ammoCommitted = true;
            this.emit();
        }

        if (now < this.reloadEndsAt) return;
        this.reloadEndsAt = 0;
        this.reloadAmmoAt = 0;
        this.ammoCommitted = false;
        this.emit();
    }

    get reloading(): boolean {
        return this.reloadEndsAt > 0;
    }

    snapshot(): WeaponSnapshot {
        return {
            name: this.config.name,
            magazine: this.magazine,
            reserve: this.reserve,
            reloading: this.reloading
        };
    }

    private emit(): void {
        const snapshot = this.snapshot();
        this.listeners.forEach((listener) => listener(snapshot));
    }
}
