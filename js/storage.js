const KEYS = {
    best: "m2blocks:best",
    state: "m2blocks:state",
    sound: "m2blocks:sound",
    mode: "m2blocks:mode"
};

const validMode = mode => ["classic", "hard", "expert"].includes(mode);

function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, val) {
    try { localStorage.setItem(key, val); } catch { /* storage may be unavailable */ }
}

export function loadBest(mode = "classic") {
    const key = validMode(mode) && mode !== "classic" ? `${KEYS.best}:${mode}` : KEYS.best;
    const value = Number(read(key));
    return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function saveBest(value, mode = "classic") {
    const key = validMode(mode) && mode !== "classic" ? `${KEYS.best}:${mode}` : KEYS.best;
    write(key, String(value));
}

export function loadState(mode = "classic") {
    const key = validMode(mode) && mode !== "classic" ? `${KEYS.state}:${mode}` : KEYS.state;
    try {
        const raw = read(key);
        return raw === null ? null : JSON.parse(raw);
    } catch {
        return null;
    }
}

export function saveState(state, mode = "classic") {
    const key = validMode(mode) && mode !== "classic" ? `${KEYS.state}:${mode}` : KEYS.state;
    write(key, JSON.stringify(state));
}

export const loadSound = () => read(KEYS.sound) !== "off";
export const saveSound = on => write(KEYS.sound, on ? "on" : "off");

export function loadMode() {
    const mode = read(KEYS.mode);
    return validMode(mode) ? mode : "classic";
}

export function saveMode(mode) {
    if (validMode(mode)) write(KEYS.mode, mode);
}
