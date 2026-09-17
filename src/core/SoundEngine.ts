/**
 * SoundEngine — plays preset synth sounds or custom audio files via Web Audio API.
 * Sounds are deduplicated per block: the same block can only trigger a new sound
 * once its previous instance has finished (or after a minimum gap).
 */

const AUDIO_CTX = (() => {
    try { return new AudioContext(); } catch { return null; }
})();

const LAST_PLAY: Map<string, number> = new Map();
const MIN_GAP_MS = 80; // minimum ms between repeated triggers for the same block

/** Play a preset synth sound with pitch and speed multipliers */
function playPreset(preset: string, volume: number, pitch: number, speed: number, ctx: AudioContext): void {
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume));
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.connect(gain);

    const now = ctx.currentTime;
    // pitch shifts all frequencies; speed compresses/stretches all durations
    const f = (hz: number) => hz * pitch;
    const d = (s: number) => s / speed;

    switch (preset) {
        case 'beep':
            osc.type = 'square';
            osc.frequency.setValueAtTime(f(880), now);
            gain.gain.setValueAtTime(volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + d(0.15));
            osc.start(now);
            osc.stop(now + d(0.15));
            break;

        case 'click':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f(1200), now);
            gain.gain.setValueAtTime(volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + d(0.04));
            osc.start(now);
            osc.stop(now + d(0.04));
            break;

        case 'buzz':
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f(110), now);
            gain.gain.setValueAtTime(volume * 0.6, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + d(0.3));
            osc.start(now);
            osc.stop(now + d(0.3));
            break;

        case 'ding':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f(1760), now);
            gain.gain.setValueAtTime(volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + d(0.6));
            osc.start(now);
            osc.stop(now + d(0.6));
            break;

        case 'alarm':
            osc.type = 'square';
            osc.frequency.setValueAtTime(f(440), now);
            osc.frequency.setValueAtTime(f(880), now + d(0.1));
            osc.frequency.setValueAtTime(f(440), now + d(0.2));
            osc.frequency.setValueAtTime(f(880), now + d(0.3));
            gain.gain.setValueAtTime(volume * 0.7, now);
            gain.gain.setValueAtTime(0.001, now + d(0.4));
            osc.start(now);
            osc.stop(now + d(0.4));
            break;

        default:
            osc.type = 'square';
            osc.frequency.setValueAtTime(f(660), now);
            gain.gain.setValueAtTime(volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + d(0.1));
            osc.start(now);
            osc.stop(now + d(0.1));
    }
}

/** Play a custom audio file — pitch shifts frequency, speed changes playback rate */
function playCustom(url: string, volume: number, pitch: number, speed: number, ctx: AudioContext): void {
    fetch(url)
        .then(r => r.arrayBuffer())
        .then(buf => ctx.decodeAudioData(buf))
        .then(decoded => {
            const src = ctx.createBufferSource();
            src.buffer = decoded;
            // playbackRate controls speed; detune (cents) controls pitch independently
            src.playbackRate.value = speed;
            src.detune.value = 1200 * Math.log2(pitch); // semitones → cents
            const gain = ctx.createGain();
            gain.gain.value = Math.max(0, Math.min(1, volume));
            src.connect(gain);
            gain.connect(ctx.destination);
            src.start(ctx.currentTime);
        })
        .catch(() => {/* silently ignore bad URLs */});
}

export function triggerSound(
    blockId: string,
    preset: string,
    customFile: string,
    volume: number,
    pitch: number,
    speed: number
): void {
    if (!AUDIO_CTX) return;

    const now = performance.now();
    const last = LAST_PLAY.get(blockId) ?? 0;
    if (now - last < MIN_GAP_MS) return;
    LAST_PLAY.set(blockId, now);

    // Resume context if suspended (browser autoplay policy)
    if (AUDIO_CTX.state === 'suspended') {
        AUDIO_CTX.resume().then(() => {
            playSoundInner(preset, customFile, volume, pitch, speed, AUDIO_CTX!);
        });
    } else {
        playSoundInner(preset, customFile, volume, pitch, speed, AUDIO_CTX);
    }
}

function playSoundInner(
    preset: string,
    customFile: string,
    volume: number,
    pitch: number,
    speed: number,
    ctx: AudioContext
): void {
    if (preset === 'custom' && customFile) {
        playCustom(customFile, volume, pitch, speed, ctx);
    } else {
        playPreset(preset, volume, pitch, speed, ctx);
    }
}
