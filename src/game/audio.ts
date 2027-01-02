/**
 * Original local Web Audio effects. No external audio assets or network calls.
 */
export class WeaponAudio {
    private context: AudioContext | null = null;
    private noiseBuffer: AudioBuffer | null = null;

    unlock(): void {
        if (!this.context) {
            this.context = new window.AudioContext();
            const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.35, this.context.sampleRate);
            const channel = buffer.getChannelData(0);
            for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
            this.noiseBuffer = buffer;
        }
        if (this.context.state === 'suspended') void this.context.resume();
    }

    playShot(): void {
        this.unlock();
        const context = this.context;
        const noiseBuffer = this.noiseBuffer;
        if (!context || !noiseBuffer) return;

        const now = context.currentTime;
        const noise = context.createBufferSource();
        noise.buffer = noiseBuffer;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(4200, now);
        filter.frequency.exponentialRampToValueAtTime(550, now + 0.14);
        const noiseGain = context.createGain();
        noiseGain.gain.setValueAtTime(0.32, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(context.destination);
        noise.start(now);
        noise.stop(now + 0.17);

        const body = context.createOscillator();
        body.type = 'sine';
        body.frequency.setValueAtTime(115, now);
        body.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        const bodyGain = context.createGain();
        bodyGain.gain.setValueAtTime(0.28, now);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        body.connect(bodyGain);
        bodyGain.connect(context.destination);
        body.start(now);
        body.stop(now + 0.13);
    }

    playReload(): void {
        this.unlock();
        const context = this.context;
        const buffer = this.noiseBuffer;
        if (!context || !buffer) return;

        const now = context.currentTime;
        // Three deliberately different mechanical transients: mag release,
        // magazine seating, then the heavier bolt returning to battery.
        this.playMechanicalClick(now, 0.02, 1450, 0.045, 0.12);
        this.playMechanicalClick(now, 0.72, 980, 0.075, 0.19);
        this.playMechanicalClick(now, 1.38, 720, 0.12, 0.25);
        this.playNoiseClack(now, buffer, 0.02, 0.035, 2600, 0.12);
        this.playNoiseClack(now, buffer, 0.72, 0.055, 1800, 0.18);
        this.playNoiseClack(now, buffer, 1.38, 0.085, 1250, 0.23);

        const bolt = context.createOscillator();
        const boltGain = context.createGain();
        const boltFilter = context.createBiquadFilter();
        bolt.type = 'triangle';
        bolt.frequency.setValueAtTime(180, now + 1.38);
        bolt.frequency.exponentialRampToValueAtTime(72, now + 1.58);
        boltFilter.type = 'lowpass';
        boltFilter.frequency.value = 650;
        boltGain.gain.setValueAtTime(0.0001, now + 1.38);
        boltGain.gain.exponentialRampToValueAtTime(0.12, now + 1.405);
        boltGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.62);
        bolt.connect(boltFilter);
        boltFilter.connect(boltGain);
        boltGain.connect(context.destination);
        bolt.start(now + 1.38);
        bolt.stop(now + 1.63);
    }

    playHit(): void {
        this.unlock();
        const context = this.context;
        if (!context) return;
        const now = context.currentTime;
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(780, now);
        tone.frequency.exponentialRampToValueAtTime(420, now + 0.07);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        tone.connect(gain);
        gain.connect(context.destination);
        tone.start(now);
        tone.stop(now + 0.09);
    }

    destroy(): void {
        if (this.context && this.context.state !== 'closed') void this.context.close();
        this.context = null;
        this.noiseBuffer = null;
    }

    private playMechanicalClick(
        now: number, offset: number, frequency: number, duration: number, volume: number
    ): void {
        const context = this.context;
        if (!context) return;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const filter = context.createBiquadFilter();
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(frequency, now + offset);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.38, now + offset + duration);
        filter.type = 'bandpass';
        filter.frequency.value = frequency * 0.72;
        filter.Q.value = 1.8;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(volume, now + offset + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
        oscillator.connect(filter);
        filter.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now + offset);
        oscillator.stop(now + offset + duration + 0.005);
    }

    private playNoiseClack(
        now: number, buffer: AudioBuffer, offset: number, duration: number, frequency: number, volume: number
    ): void {
        const context = this.context;
        if (!context) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        filter.type = 'bandpass';
        filter.frequency.value = frequency;
        filter.Q.value = 1.2;
        gain.gain.setValueAtTime(volume, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(context.destination);
        source.start(now + offset);
        source.stop(now + offset + duration + 0.005);
    }
}
