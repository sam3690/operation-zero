/**
 * Small original Web Audio effects for the prototype. These are synthesized locally;
 * no external audio files, network requests, or paid services are required.
 */
export class WeaponAudio {
    private context: AudioContext | null = null;
    private noiseBuffer: AudioBuffer | null = null;

    unlock(): void {
        if (!this.context) {
            const AudioContextClass = window.AudioContext;
            this.context = new AudioContextClass();
            const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.2, this.context.sampleRate);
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
        if (!context) return;
        const now = context.currentTime;

        // Two short, descending metallic clicks give reloads a clear local cue.
        for (const [offset, frequency] of [[0, 920], [0.16, 620]] as const) {
            const tone = context.createOscillator();
            const gain = context.createGain();
            tone.type = 'square';
            tone.frequency.setValueAtTime(frequency, now + offset);
            tone.frequency.exponentialRampToValueAtTime(frequency * 0.52, now + offset + 0.075);
            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
            tone.connect(gain);
            gain.connect(context.destination);
            tone.start(now + offset);
            tone.stop(now + offset + 0.1);
        }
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
}
