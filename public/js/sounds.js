// =============================================
// SOUNDS.JS — Web Audio API Sound Effects
// =============================================

const SoundManager = (() => {
    let audioCtx = null;
    let enabled = true;

    function getCtx() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        return audioCtx;
    }

    function ensureResumed() {
        const ctx = getCtx();
        if (ctx.state === 'suspended') ctx.resume();
    }

    function playTone(freq, duration, type = 'sine', volume = 0.15) {
        ensureResumed();
        const ctx = getCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(volume, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + duration);
    }

    function playNoise(duration, volume = 0.1) {
        ensureResumed();
        const ctx = getCtx();
        const bufferSize = ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.max(0, 1 - i / bufferSize);
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, ctx.currentTime);
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start();
    }

    return {
        toggle() {
            enabled = !enabled;
            return enabled;
        },

        isEnabled() { return enabled; },

        move() {
            if (!enabled) return;
            // Stone sliding sound
            playNoise(0.15, 0.08);
            playTone(220, 0.15, 'triangle', 0.06);
            setTimeout(() => playTone(330, 0.1, 'triangle', 0.04), 80);
        },

        capture() {
            if (!enabled) return;
            // Dramatic crash
            playNoise(0.4, 0.2);
            playTone(110, 0.3, 'sawtooth', 0.1);
            setTimeout(() => playTone(80, 0.3, 'sawtooth', 0.08), 50);
            setTimeout(() => playNoise(0.2, 0.15), 100);
        },

        check() {
            if (!enabled) return;
            // Warning bell
            playTone(880, 0.3, 'sine', 0.12);
            setTimeout(() => playTone(880, 0.3, 'sine', 0.08), 200);
            setTimeout(() => playTone(660, 0.4, 'sine', 0.1), 400);
        },

        castle() {
            if (!enabled) return;
            playNoise(0.2, 0.08);
            playTone(200, 0.2, 'triangle', 0.06);
            setTimeout(() => {
                playNoise(0.15, 0.06);
                playTone(260, 0.15, 'triangle', 0.05);
            }, 200);
        },

        victory() {
            if (!enabled) return;
            // Fanfare
            const notes = [523, 659, 784, 1047];
            notes.forEach((freq, i) => {
                setTimeout(() => playTone(freq, 0.3, 'sine', 0.1), i * 150);
            });
        },

        defeat() {
            if (!enabled) return;
            // Sad tones
            const notes = [440, 370, 330, 220];
            notes.forEach((freq, i) => {
                setTimeout(() => playTone(freq, 0.4, 'sine', 0.08), i * 200);
            });
        },

        click() {
            if (!enabled) return;
            playTone(600, 0.05, 'square', 0.04);
        },

        lowTime() {
            if (!enabled) return;
            playTone(440, 0.1, 'square', 0.06);
        },

        notify() {
            if (!enabled) return;
            playTone(660, 0.15, 'sine', 0.08);
            setTimeout(() => playTone(880, 0.15, 'sine', 0.08), 100);
        }
    };
})();
