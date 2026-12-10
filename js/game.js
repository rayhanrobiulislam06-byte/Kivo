import { ROWS, COLS, createGrid, cloneGrid, dropBlock, isColumnFull, isBoardFull } from "./grid.js";
import { resolveMerges } from "./merge.js";
import { loadBest, saveBest, loadState, saveState } from "./storage.js";

const MODE_RULES = {
    classic: {
        label: "Classic",
        undoLimit: 10,
        description: "The original M2 BLOCKS experience. Build merges and beat your best score.",
        spawn: [2, 2, 2, 4, 4, 8]
    },
    hard: {
        label: "Hard",
        undoLimit: 3,
        description: "More high-value blocks and only three Undo moves.",
        spawn: [2, 2, 4, 4, 8, 8, 16, 16, 32]
    },
    expert: {
        label: "Expert Survival",
        undoLimit: 0,
        description: "No Undo. Every six moves, the incoming block pool becomes tougher.",
        spawnByTier: [
            [2, 2, 4, 4, 8],
            [2, 4, 4, 8, 8, 16],
            [4, 4, 8, 8, 16, 16, 32],
            [4, 8, 8, 16, 16, 32, 64],
            [8, 8, 16, 16, 32, 64, 128],
            [8, 16, 16, 32, 64, 64, 128, 256]
        ]
    }
};

export const GAME_MODES = Object.freeze(Object.fromEntries(
    Object.entries(MODE_RULES).map(([id, rule]) => [id, Object.freeze({
        label: rule.label,
        undoLimit: rule.undoLimit,
        description: rule.description
    })])
));

const isValidMode = mode => Object.hasOwn(MODE_RULES, mode);
const isValidBlockValue = v => Number.isInteger(v) && v >= 2 &&
    v <= 1073741824 && (v & (v - 1)) === 0;

function randomBlock(mode, moves) {
    const rule = MODE_RULES[mode];
    if (mode === "expert") {
        const tier = Math.min(Math.floor(moves / 6), rule.spawnByTier.length - 1);
        const pool = rule.spawnByTier[tier];
        return pool[Math.floor(Math.random() * pool.length)];
    }
    const pool = rule.spawn;
    return pool[Math.floor(Math.random() * pool.length)];
}

export class Game {
    constructor(mode = "classic") {
        this.mode = isValidMode(mode) ? mode : "classic";
        this.rules = MODE_RULES[this.mode];
        this.best = loadBest(this.mode);
        this.history = [];
        const saved = loadState(this.mode);
        if (saved) this.restore(saved);
        else this.newGame();
    }

    newGame() {
        this.grid = createGrid();
        this.score = 0;
        this.moves = 0;
        this.next = randomBlock(this.mode, this.moves);
        this.gameOver = false;
        this.history = [];
        this.persist();
    }

    snapshot() {
        return {
            mode: this.mode,
            grid: cloneGrid(this.grid),
            score: this.score,
            next: this.next,
            moves: this.moves,
            gameOver: this.gameOver
        };
    }

    restore(state) {
        const validGrid = state && Array.isArray(state.grid) &&
            state.grid.length === ROWS &&
            state.grid.every(row => Array.isArray(row) && row.length === COLS &&
                row.every(value => value === 0 || isValidBlockValue(value)));

        if (!validGrid) return this.newGame();

        this.grid = cloneGrid(state.grid);
        this.score = typeof state.score === "number" &&
            Number.isFinite(state.score) && state.score >= 0 ? state.score : 0;
        this.next = isValidBlockValue(state.next) ? state.next : randomBlock(this.mode, 0);
        this.moves = Number.isInteger(state.moves) && state.moves >= 0 ? state.moves : 0;
        this.gameOver = state.gameOver === true;
        this.history = [];
    }

    persist() {
        saveState(this.snapshot(), this.mode);
    }

    play(col) {
        if (!Number.isInteger(col) || col < 0 || col >= COLS) return null;
        if (this.gameOver || isColumnFull(this.grid, col)) return null;

        if (this.rules.undoLimit > 0) {
            this.history.push(this.snapshot());
            if (this.history.length > this.rules.undoLimit) this.history.shift();
        }

        const row = dropBlock(this.grid, col, this.next);
        if (row < 0) return null;

        const placed = cloneGrid(this.grid);
        const steps = resolveMerges(this.grid, [row, col]);

        for (const step of steps) this.score += step.score;
        this.moves += 1;
        this.next = randomBlock(this.mode, this.moves);

        if (this.score > this.best) {
            this.best = this.score;
            saveBest(this.best, this.mode);
        }
        if (isBoardFull(this.grid)) this.gameOver = true;

        this.persist();
        return { placed, steps };
    }

    undo() {
        if (this.rules.undoLimit === 0) return false;
        const state = this.history.pop();
        if (!state) return false;
        this.grid = cloneGrid(state.grid);
        this.score = state.score;
        this.next = state.next;
        this.moves = Number.isInteger(state.moves) ? state.moves : 0;
        this.gameOver = state.gameOver === true;
        this.persist();
        return true;
    }
}
