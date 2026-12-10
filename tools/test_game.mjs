#!/usr/bin/env node
/**
 * Automated game-engine and shimmed-UI test suite for M2 BLOCKS PWA.
 * Zero external dependencies. Runs on Node.js 18+ (including Termux).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "m2-blocks-test-"));
const tmpJs = path.join(tmpDir, "js");
fs.cpSync(path.join(ROOT, "js"), tmpJs, { recursive: true });
fs.writeFileSync(path.join(tmpDir, "package.json"), JSON.stringify({ type: "module" }));

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log(`PASS: ${name}`);
    } catch (err) {
        failed++;
        console.error(`FAIL: ${name}\n  ${err.stack || err.message}`);
    }
}

function createStorageMock() {
    const map = new Map();
    return {
        getItem: k => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        removeItem: k => map.delete(k),
        clear: () => map.clear()
    };
}

try {
    globalThis.localStorage = createStorageMock();

    const gridMod = await import(pathToFileURL(path.join(tmpJs, "grid.js")).href);
    const mergeMod = await import(pathToFileURL(path.join(tmpJs, "merge.js")).href);
    const gameMod = await import(pathToFileURL(path.join(tmpJs, "game.js")).href);
    const storageMod = await import(pathToFileURL(path.join(tmpJs, "storage.js")).href);

    const { ROWS, COLS, createGrid, dropBlock, isColumnFull, isBoardFull } = gridMod;
    const { findGroup, resolveMerges } = mergeMod;
    const { Game, GAME_MODES } = gameMod;

    await test("1. 7x5 grid creation", () => {
        const g = createGrid();
        assert.equal(ROWS, 7);
        assert.equal(COLS, 5);
        assert.equal(g.length, 7);
        for (const row of g) {
            assert.equal(row.length, 5);
            assert.ok(row.every(v => v === 0));
        }
    });

    await test("2. Block dropping and full-column behavior", () => {
        const g = createGrid();
        for (let i = 0; i < ROWS; i++) {
            const r = dropBlock(g, 0, 2);
            assert.equal(r, i);
        }
        assert.equal(isColumnFull(g, 0), true);
        assert.equal(dropBlock(g, 0, 2), -1);
        assert.equal(isBoardFull(g), false);
    });

    await test("3. Horizontal and vertical merges", () => {
        const gh = createGrid();
        gh[0][1] = 2;
        gh[0][2] = 2;
        assert.equal(findGroup(gh, 0, 1).length, 2);
        const stepsH = resolveMerges(gh, [0, 2]);
        assert.equal(stepsH.length, 1);
        assert.equal(stepsH[0].newValue, 4);
        assert.equal(gh[0][1], 4);
        assert.equal(gh[0][2], 0);

        const gv = createGrid();
        gv[0][3] = 4;
        gv[1][3] = 4;
        const stepsV = resolveMerges(gv, [1, 3]);
        assert.equal(stepsV.length, 1);
        assert.equal(stepsV[0].newValue, 8);
        assert.equal(gv[0][3], 8);
        assert.equal(gv[1][3], 0);
    });

    await test("4. Chain merges and score calculation", () => {
        const g = createGrid();
        g[0][0] = 4;
        g[0][1] = 2;
        g[1][1] = 2;
        const steps = resolveMerges(g, [1, 1]);
        assert.equal(steps.length, 2);
        assert.equal(steps[0].newValue, 4);
        assert.equal(steps[1].newValue, 8);
        const totalScore = steps.reduce((sum, s) => sum + s.score, 0);
        assert.equal(totalScore, 12);
        assert.equal(g[0][0], 8);
    });

    await test("5. Valid and invalid column inputs in Game.play", () => {
        localStorage.clear();
        const game = new Game();
        for (const bad of [-1, 5, 1.5, "2", null, undefined, NaN]) {
            assert.equal(game.play(bad), null);
        }
        assert.equal(game.history.length, 0);

        const res = game.play(2);
        assert.ok(res && res.placed);
        assert.equal(game.history.length, 1);
    });

    await test("6. Undo and 10-step history limit", () => {
        localStorage.clear();
        const game = new Game();
        for (let i = 0; i < 12; i++) {
            game.play(i % COLS);
        }
        assert.equal(game.history.length, 10);
        let undone = 0;
        while (game.undo()) undone++;
        assert.equal(undone, 10);
        assert.equal(game.undo(), false);
    });

    await test("7. Valid and corrupted saved game restoration (grid & next)", () => {
        localStorage.clear();
        const game = new Game();

        const validGrid = createGrid();
        validGrid[6][0] = 16;
        game.restore({ grid: validGrid, score: 120, next: 8, gameOver: false });
        assert.equal(game.grid[6][0], 16);
        assert.equal(game.score, 120);
        assert.equal(game.next, 8);

        const badGrid = createGrid();
        badGrid[6][0] = 3;
        game.restore({ grid: badGrid, score: 50, next: 4, gameOver: false });
        assert.equal(game.grid[6][0], 0);
        assert.equal(game.score, 0);

        const negGrid = createGrid();
        negGrid[6][0] = -2;
        game.restore({ grid: negGrid, score: 50, next: 4, gameOver: false });
        assert.equal(game.grid[6][0], 0);

        const okGrid = createGrid();
        okGrid[6][0] = 4;
        for (const badNext of [null, 0, -4, 3, "8", NaN]) {
            game.restore({ grid: okGrid, score: 20, next: badNext, gameOver: false });
            assert.ok([2, 4, 8].includes(game.next));
        }
    });

    await test("8. Restart behavior", () => {
        localStorage.clear();
        const game = new Game();
        game.play(0);
        game.play(1);
        assert.ok(game.history.length > 0);
        game.newGame();
        assert.equal(game.score, 0);
        assert.equal(game.history.length, 0);
        assert.equal(game.gameOver, false);
        assert.ok(game.grid.every(row => row.every(v => v === 0)));
    });

    await test("10. Hard mode: stronger spawn pool and 3-step Undo limit", () => {
        localStorage.clear();
        const originalRandom = Math.random;
        Math.random = () => 0.999999;
        try {
            const hard = new Game("hard");
            assert.equal(hard.next, 32);
            for (let i = 0; i < 4; i++) hard.play(i);
            assert.equal(hard.history.length, 3);
            let undone = 0;
            while (hard.undo()) undone++;
            assert.equal(undone, 3);
            assert.equal(GAME_MODES.hard.undoLimit, 3);
        } finally {
            Math.random = originalRandom;
        }
    });

    await test("11. Expert mode: no Undo and progressive block pool", () => {
        localStorage.clear();
        const originalRandom = Math.random;
        Math.random = () => 0.999999;
        try {
            const expert = new Game("expert");
            assert.equal(expert.next, 8);
            for (let i = 0; i < 5; i++) {
                assert.ok(expert.play(i % COLS));
            }
            assert.equal(expert.next, 8);
            assert.ok(expert.play(0));
            assert.equal(expert.next, 16);
            assert.equal(expert.moves, 6);
            assert.equal(expert.history.length, 0);
            assert.equal(expert.undo(), false);
        } finally {
            Math.random = originalRandom;
        }
    });

    await test("12. Mode-specific save states and best scores stay separate", () => {
        localStorage.clear();
        const { saveBest, loadBest, loadState } = storageMod;
        saveBest(111, "classic");
        saveBest(222, "hard");
        saveBest(333, "expert");
        const classic = new Game("classic");
        const hard = new Game("hard");
        const expert = new Game("expert");
        classic.play(0);
        hard.play(1);
        expert.play(2);
        const savedClassic = classic.snapshot();
        const savedHard = hard.snapshot();
        const savedExpert = expert.snapshot();

        assert.equal(loadBest("classic"), 111);
        assert.equal(loadBest("hard"), 222);
        assert.equal(loadBest("expert"), 333);
        assert.ok(loadState("classic"));
        assert.ok(loadState("hard"));
        assert.ok(loadState("expert"));
        assert.equal(loadState("hard").mode, "hard");

        for (const [mode, expected] of [
            ["classic", savedClassic],
            ["hard", savedHard],
            ["expert", savedExpert]
        ]) {
            const reloaded = new Game(mode);
            assert.deepEqual(reloaded.grid, expected.grid);
            assert.equal(reloaded.score, expected.score);
            assert.equal(reloaded.next, expected.next);
            assert.equal(reloaded.moves, expected.moves);
        }
    });

    function createClassList() {
        const set = new Set();
        return {
            add: (...cls) => cls.forEach(c => set.add(c)),
            remove: (...cls) => cls.forEach(c => set.delete(c)),
            contains: c => set.has(c),
            toggle: (c, force) => {
                if (force === undefined) {
                    if (set.has(c)) { set.delete(c); return false; }
                    set.add(c); return true;
                }
                if (force) set.add(c); else set.delete(c);
                return !!force;
            }
        };
    }

    function createElement(tag, id = "") {
        const listeners = new Map();
        const attrs = new Map();
        const el = {
            tagName: tag.toUpperCase(),
            id,
            children: [],
            dataset: {},
            classList: createClassList(),
            textContent: "",
            value: "",
            disabled: false,
            open: false,
            isContentEditable: false,
            style: {},
            set className(val) {
                el.classList = createClassList();
                String(val).split(/\s+/).filter(Boolean).forEach(c => el.classList.add(c));
            },
            set innerHTML(val) {
                if (val === "") el.children = [];
            },
            appendChild(child) {
                el.children.push(child);
                return child;
            },
            addEventListener(type, fn) {
                if (!listeners.has(type)) listeners.set(type, []);
                listeners.get(type).push(fn);
            },
            dispatch(type, eventObj = {}) {
                for (const fn of listeners.get(type) || []) fn(eventObj);
            },
            querySelector: () => ({ addEventListener: () => {}, remove: () => {} }),
            closest: sel => {
                if (sel === ".cell" && el.classList.contains("cell")) return el;
                if (sel.includes("button") && ["BUTTON", "A", "INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return el;
                if (sel.includes("[contenteditable]") && (el.isContentEditable || attrs.has("contenteditable"))) return el;
                return null;
            },
            setAttribute: (k, v) => attrs.set(k, v),
            removeAttribute: k => attrs.delete(k),
            hasAttribute: k => attrs.has(k),
            showModal: () => { el.open = true; },
            close: () => { el.open = false; },
            get offsetWidth() { return 100; }
        };
        return el;
    }

    await test("9. UI: Undo disabled state, Help dialog, Keyboard focus guard & Haptic fallback", async () => {
        localStorage.clear();
        const elements = new Map([
            ["game-board", createElement("div", "game-board")],
            ["score", createElement("strong", "score")],
            ["best-score", createElement("strong", "best-score")],
            ["next-block", createElement("strong", "next-block")],
            ["sound-toggle", createElement("button", "sound-toggle")],
            ["undo-button", createElement("button", "undo-button")],
            ["restart-button", createElement("button", "restart-button")],
            ["help-button", createElement("button", "help-button")],
            ["help-dialog", createElement("dialog", "help-dialog")],
            ["help-close", createElement("button", "help-close")],
            ["help-done", createElement("button", "help-done")],
            ["mode-select", createElement("select", "mode-select")],
            ["mode-description", createElement("p", "mode-description")],
            ["mode-progress", createElement("small", "mode-progress")]
        ]);

        const docListeners = new Map();
        globalThis.Element = function () {};
        globalThis.document = {
            getElementById: id => elements.get(id) || null,
            createElement: tag => createElement(tag),
            body: createElement("body"),
            addEventListener: (type, fn) => {
                if (!docListeners.has(type)) docListeners.set(type, []);
                docListeners.get(type).push(fn);
            }
        };
        globalThis.window = {
            addEventListener: () => {},
            location: { reload: () => {} }
        };
        Object.defineProperty(globalThis, "navigator", {
            value: {},
            configurable: true
        });

        await import(pathToFileURL(path.join(tmpJs, "ui.js")).href);

        const boardEl = elements.get("game-board");
        const undoBtn = elements.get("undo-button");
        const helpBtn = elements.get("help-button");
        const helpDialog = elements.get("help-dialog");
        const helpDone = elements.get("help-done");

        assert.equal(boardEl.children.length, 35);
        assert.equal(undoBtn.disabled, true, "Undo disabled initially");

        helpBtn.dispatch("click");
        assert.equal(helpDialog.open, true);
        helpDone.dispatch("click");
        assert.equal(helpDialog.open, false);

        const focusedButton = createElement("button");
        Object.setPrototypeOf(focusedButton, globalThis.Element.prototype);
        for (const fn of docListeners.get("keydown") || []) {
            fn({ key: "1", target: focusedButton, preventDefault: () => {} });
        }
        assert.equal(undoBtn.disabled, true, "Shortcut ignored when focus is on button");

        const editableDiv = createElement("div");
        editableDiv.isContentEditable = true;
        Object.setPrototypeOf(editableDiv, globalThis.Element.prototype);
        for (const fn of docListeners.get("keydown") || []) {
            fn({ key: "2", target: editableDiv, preventDefault: () => {} });
        }
        assert.equal(undoBtn.disabled, true, "Shortcut ignored when focus is contenteditable");

        for (const fn of docListeners.get("keydown") || []) {
            fn({ key: "1", target: document.body, preventDefault: () => {} });
        }
        await new Promise(r => setTimeout(r, 30));
        assert.equal(undoBtn.disabled, false, "Undo enabled after valid keyboard play");

        for (const fn of docListeners.get("keydown") || []) {
            fn({ key: "ArrowRight", target: document.body, preventDefault: () => {} });
        }
        assert.equal(boardEl.children[1].classList.contains("col-selected"), true);

        const modeSelect = elements.get("mode-select");
        modeSelect.value = "expert";
        modeSelect.dispatch("change");
        assert.equal(undoBtn.disabled, true, "Undo disabled in Expert mode");
        assert.match(elements.get("mode-description").textContent, /No Undo/i);
        assert.match(elements.get("mode-progress").textContent, /Difficulty 1\/6/);

        modeSelect.value = "hard";
        modeSelect.dispatch("change");
        assert.match(undoBtn.textContent, /0\/3/);
        assert.match(elements.get("mode-description").textContent, /three Undo/i);
    });
} finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
