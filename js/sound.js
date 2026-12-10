let ctx = null;
let enabled = true;

export const setEnabled = v => { enabled = v; };
export const isEnabled = () => enabled;

function tone(freq, dur = 0.1, type = "sine", vol = 0.08) {
    if (!enabled) return;
    try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === "suspended") ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
    } catch { /* ignore */ }
}

export const playDrop = () => tone(220, 0.08, "triangle");
export const playMerge = (level = 1) => tone(300 + level * 70, 0.16, "sine");
export const playOver = () => tone(120, 0.45, "sawtooth");
