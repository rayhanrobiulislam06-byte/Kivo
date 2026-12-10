import { ROWS, COLS } from "./grid.js";
import { Game, GAME_MODES } from "./game.js";
import * as sound from "./sound.js";
import { loadSound, saveSound, loadMode, saveMode } from "./storage.js";

const $ = id => document.getElementById(id);
const boardEl = $("game-board");
const scoreEl = $("score");
const bestEl = $("best-score");
const nextEl = $("next-block");
const soundBtn = $("sound-toggle");
const undoBtn = $("undo-button");
const helpDialog = $("help-dialog");
const modeSelect = $("mode-select");
const modeDescription = $("mode-description");
const modeProgress = $("mode-progress");
const statusEl = $("game-status");

const DEFAULT_STATUS = "Tap a column to drop. Match numbers to merge!";
let game = new Game(loadMode() || modeSelect.value || "classic");
let busy = false;
let selectedCol = null;
let statusTimer = null;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function vibrate(pattern) {
    try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
            navigator.vibrate(pattern);
        }
    } catch { /* optional device feature */ }
}

function setStatus(message, isCombo = false) {
    if (!statusEl) return;
    if (statusTimer) {
        clearTimeout(statusTimer);
        statusTimer = null;
    }
    statusEl.textContent = message;
    statusEl.classList.toggle("combo-active", isCombo);
    if (isCombo) {
        statusTimer = setTimeout(() => {
            statusEl.textContent = DEFAULT_STATUS;
            statusEl.classList.remove("combo-active");
            statusTimer = null;
        }, 1600);
    }
}

function buildBoard() {
    boardEl.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            cell.dataset.col = c;
            boardEl.appendChild(cell);
        }
    }
    applyColumnHighlight();
}

function applyColumnHighlight() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const cell = boardEl.children[r * COLS + c];
            if (cell) cell.classList.toggle("col-selected", selectedCol === c);
        }
    }
}

function renderGrid(grid, mergeValue = null) {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const value = grid[r][c];
            const cell = boardEl.children[r * COLS + c];
            if (!cell) continue;

            if (String(value) !== (cell.dataset.value ?? "0")) {
                cell.dataset.value = value;
                cell.dataset.digits = String(value).length;
                cell.textContent = value || "";
            }

            cell.classList.toggle("block", value > 0);
            cell.classList.toggle("col-selected", selectedCol === c);

            if (mergeValue && value === mergeValue) {
                if (cell.classList.contains("merging")) {
                    cell.classList.remove("merging");
                    void cell.offsetWidth;
                }
                cell.classList.add("merging");
            } else {
                cell.classList.remove("merging");
            }
        }
    }
}

function updateHud() {
    scoreEl.textContent = game.score;
    bestEl.textContent = game.best;
    nextEl.textContent = game.next;
    nextEl.dataset.value = String(game.next);
    nextEl.dataset.digits = String(game.next).length;

    undoBtn.disabled = game.rules.undoLimit === 0 || game.history.length === 0;
    undoBtn.textContent = game.rules.undoLimit === 0
        ? "↶ Undo unavailable"
        : `↶ Undo (${game.history.length}/${game.rules.undoLimit})`;

    modeDescription.textContent = GAME_MODES[game.mode].description;
    if (game.mode === "expert") {
        const tier = Math.min(Math.floor(game.moves / 6) + 1, 6);
        modeProgress.textContent = `Move ${game.moves} · Difficulty ${tier}/6`;
    } else if (game.mode === "hard") {
        modeProgress.textContent = `Hard Mode · ${game.rules.undoLimit} Undo limit`;
    } else {
        modeProgress.textContent = `Classic Mode · ${game.rules.undoLimit} Undo limit`;
    }
}

function showGameOver(playEffects = true) {
    boardEl.querySelector(".overlay")?.remove();
    if (playEffects) {
        sound.playOver();
        vibrate([30, 40, 30]);
    }
    const overlay = document.createElement("div");
    overlay.className = "overlay";
    const heading = document.createElement("h2");
    heading.textContent = game.mode === "expert" ? "Survival Over" : "Game Over";
    const result = document.createElement("p");
    result.textContent = `Score: ${game.score} · Best: ${game.best}`;
    const button = document.createElement("button");
    button.className = "primary-button";
    button.textContent = "Play Again";
    button.addEventListener("click", restart);
    overlay.append(heading, result, button);
    boardEl.appendChild(overlay);
}

async function handlePlay(col) {
    if (busy || game.gameOver) return;
    const result = game.play(col);
    if (!result) {
        boardEl.classList.remove("shake");
        void boardEl.offsetWidth;
        boardEl.classList.add("shake");
        vibrate([15, 25, 15]);
        return;
    }

    busy = true;
    sound.playDrop();
    vibrate(10);
    renderGrid(result.placed);

    let comboLevel = 1;
    for (const step of result.steps) {
        await wait(220);
        renderGrid(step.snapshot, step.newValue);
        sound.playMerge(comboLevel);
        if (comboLevel >= 2) {
            setStatus(`Combo ×${comboLevel}! Merged ${step.newValue}`, true);
        }
        comboLevel++;
        vibrate(18);
    }

    updateHud();
    if (game.gameOver) showGameOver();
    busy = false;
}

function restart() {
    if (busy) return;
    game.newGame();
    selectedCol = null;
    setStatus(DEFAULT_STATUS, false);
    boardEl.querySelector(".overlay")?.remove();
    buildBoard();
    renderGrid(game.grid);
    updateHud();
}

function switchMode(mode) {
    if (busy) {
        modeSelect.value = game.mode;
        return;
    }
    if (!Object.hasOwn(GAME_MODES, mode) || mode === game.mode) return;
    saveMode(mode);
    game = new Game(mode);
    selectedCol = null;
    setStatus(DEFAULT_STATUS, false);
    boardEl.querySelector(".overlay")?.remove();
    buildBoard();
    renderGrid(game.grid);
    updateHud();
    if (game.gameOver) showGameOver(false);
}

function undo() {
    if (busy) return;
    if (game.undo()) {
        setStatus(DEFAULT_STATUS, false);
        boardEl.querySelector(".overlay")?.remove();
        renderGrid(game.grid);
        updateHud();
        vibrate(8);
    }
}

boardEl.addEventListener("click", event => {
    const cell = event.target.closest(".cell");
    if (cell) {
        selectedCol = null;
        applyColumnHighlight();
        handlePlay(Number(cell.dataset.col));
    }
});

$("restart-button").addEventListener("click", restart);
undoBtn.addEventListener("click", undo);
modeSelect.addEventListener("change", () => switchMode(modeSelect.value));

sound.setEnabled(loadSound());
soundBtn.classList.toggle("muted", !sound.isEnabled());
soundBtn.setAttribute("aria-pressed", String(sound.isEnabled()));
soundBtn.addEventListener("click", () => {
    const enabled = !sound.isEnabled();
    sound.setEnabled(enabled);
    saveSound(enabled);
    soundBtn.classList.toggle("muted", !enabled);
    soundBtn.setAttribute("aria-pressed", String(enabled));
    if (enabled) sound.playDrop();
});

$("help-button").addEventListener("click", () => {
    if (typeof helpDialog.showModal === "function") helpDialog.showModal();
    else helpDialog.setAttribute("open", "");
});

const closeHelp = () => {
    if (typeof helpDialog.close === "function" && helpDialog.open) helpDialog.close();
    else helpDialog.removeAttribute("open");
};

$("help-close").addEventListener("click", closeHelp);
$("help-done").addEventListener("click", closeHelp);
helpDialog.addEventListener("click", event => {
    if (event.target === helpDialog) closeHelp();
});

document.addEventListener("keydown", event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (helpDialog.open || helpDialog.hasAttribute("open")) return;

    const target = event.target instanceof Element ? event.target : null;
    if (target && (target.isContentEditable ||
        target.closest("button, a, input, textarea, select, [contenteditable]"))) return;

    if (event.key >= "1" && event.key <= String(COLS)) {
        const col = Number(event.key) - 1;
        selectedCol = col;
        applyColumnHighlight();
        handlePlay(col);
        return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        selectedCol = selectedCol === null
            ? (direction < 0 ? COLS - 1 : 0)
            : (selectedCol + direction + COLS) % COLS;
        applyColumnHighlight();
        return;
    }

    if (event.key === "ArrowDown") {
        event.preventDefault();
        if (selectedCol === null) selectedCol = Math.floor(COLS / 2);
        applyColumnHighlight();
        handlePlay(selectedCol);
        return;
    }

    if ((event.key === "Enter" || event.key === " ") && selectedCol !== null) {
        event.preventDefault();
        handlePlay(selectedCol);
    }
});

buildBoard();
renderGrid(game.grid);
updateHud();
modeSelect.value = game.mode;
if (game.gameOver) showGameOver(false);

function showUpdateBanner(worker) {
    if (!worker || document.getElementById("sw-update-banner")) return;

    const banner = document.createElement("div");
    banner.id = "sw-update-banner";
    banner.className = "update-banner";
    banner.setAttribute("role", "status");
    banner.innerHTML = `
        <span>A new version is ready.</span>
        <div class="update-banner-actions">
            <button type="button" class="secondary-button" data-action="dismiss">Later</button>
            <button type="button" class="primary-button" data-action="reload">Reload</button>
        </div>
    `;

    banner.querySelector('[data-action="reload"]').addEventListener("click", () => {
        worker.postMessage({ type: "SKIP_WAITING" });
    });
    banner.querySelector('[data-action="dismiss"]').addEventListener("click", () => banner.remove());
    document.body.appendChild(banner);
}

if ("serviceWorker" in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
    });

    window.addEventListener("load", async () => {
        try {
            const registration = await navigator.serviceWorker.register("./sw.js");
            console.log("SW registered:", registration.scope);

            if (registration.waiting && navigator.serviceWorker.controller) {
                showUpdateBanner(registration.waiting);
            }
            registration.addEventListener("updatefound", () => {
                const worker = registration.installing;
                if (!worker) return;
                worker.addEventListener("statechange", () => {
                    if (worker.state === "installed" && navigator.serviceWorker.controller) {
                        showUpdateBanner(worker);
                    }
                });
            });
        } catch (error) {
            console.error("SW failed:", error);
        }
    });
}
