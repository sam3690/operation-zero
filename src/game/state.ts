export type GamePhase = 'booting' | 'ready' | 'playing' | 'paused' | 'blocked';

export type GameStateSnapshot = {
    phase: GamePhase;
    mission: string;
};

const TRANSITIONS: Record<GamePhase, GamePhase[]> = {
    booting: ['ready'],
    ready: ['playing', 'blocked'],
    playing: ['paused', 'blocked'],
    paused: ['playing', 'blocked'],
    blocked: ['playing', 'paused']
};

export class GameState {
    private phase: GamePhase = 'booting';
    private readonly listeners = new Set<(snapshot: GameStateSnapshot) => void>();

    get current(): GamePhase {
        return this.phase;
    }

    subscribe(listener: (snapshot: GameStateSnapshot) => void): () => void {
        this.listeners.add(listener);
        listener({ phase: this.phase, mission: 'BLACKSITE // SECURE THE FACILITY' });
        return () => this.listeners.delete(listener);
    }

    transition(next: GamePhase): boolean {
        if (!TRANSITIONS[this.phase].includes(next)) return false;
        this.phase = next;
        const snapshot = { phase: next, mission: 'BLACKSITE // SECURE THE FACILITY' };
        this.listeners.forEach((listener) => listener(snapshot));
        return true;
    }
}
