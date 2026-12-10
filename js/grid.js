export const ROWS = 7;
export const COLS = 5;

export function createGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

export function cloneGrid(grid) {
    return grid.map(row => [...row]);
}

export function dropBlock(grid, col, value) {
    for (let r = 0; r < ROWS; r++) {
        if (grid[r][col] === 0) {
            grid[r][col] = value;
            return r;
        }
    }
    return -1;
}

export function applyGravity(grid) {
    for (let c = 0; c < COLS; c++) {
        let write = 0;
        for (let r = 0; r < ROWS; r++) {
            if (grid[r][c] !== 0) {
                const v = grid[r][c];
                grid[r][c] = 0;
                grid[write][c] = v;
                write++;
            }
        }
    }
}

export function isColumnFull(grid, col) {
    return grid[ROWS - 1][col] !== 0;
}

export function isBoardFull(grid) {
    return grid[ROWS - 1].every(v => v !== 0);
}
