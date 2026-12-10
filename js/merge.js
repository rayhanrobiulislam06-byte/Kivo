import { ROWS, COLS, applyGravity, cloneGrid } from "./grid.js";

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function findGroup(grid, r, c) {
    const value = grid[r][c];
    if (!value) return [];
    const seen = new Set([r * COLS + c]);
    const stack = [[r, c]];
    const group = [];
    while (stack.length) {
        const [cr, cc] = stack.pop();
        group.push([cr, cc]);
        for (const [dr, dc] of DIRS) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
            const key = nr * COLS + nc;
            if (seen.has(key) || grid[nr][nc] !== value) continue;
            seen.add(key);
            stack.push([nr, nc]);
        }
    }
    return group;
}

function findAnyGroup(grid, prefer) {
    if (prefer) {
        const g = findGroup(grid, prefer[0], prefer[1]);
        if (g.length >= 2) return g;
    }
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!grid[r][c]) continue;
            const g = findGroup(grid, r, c);
            if (g.length >= 2) return g;
        }
    }
    return null;
}

export function resolveMerges(grid, startCell) {
    const steps = [];
    let prefer = startCell;
    let guard = 0;

    while (guard++ < 100) {
        const group = findAnyGroup(grid, prefer);
        prefer = null;
        if (!group) break;

        const value = grid[group[0][0]][group[0][1]];
        const factor = 2 ** Math.floor(Math.log2(group.length));
        const newValue = value * factor;
        const target = [...group].sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];

        for (const [r, c] of group) grid[r][c] = 0;
        grid[target[0]][target[1]] = newValue;
        applyGravity(grid);

        steps.push({
            value,
            newValue,
            score: newValue,
            snapshot: cloneGrid(grid)
        });
    }
    return steps;
}
