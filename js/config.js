export const T = 40;
export const COLS = 60;
export const ROWS = 45;
export const AW = 20;
export const AH = 15;
export const N = COLS * ROWS;

export const CONFIG = {
    ACTIVATION_THRESHOLD: 120,

    PLAYER_SPEED: 170,
    MAX_HP: 100,
    MAX_BOMBS: 2,

    START_POWER: 2,
    MAX_POWER: 8,

    FUSE: 2.4,
    FLAME: 0.5,
    BOMB_DAMAGE: 30,
    INVULN: 1.3,
    HEAL: 30,

    BLOCK_DENSITY: 0.38,
    ITEM_CHANCE: 0.16,
    NPCS_PER_AREA: 1
};

export const MON = {
    slime: {
        hp: 1,
        speed: 55,
        touch: 8,
        score: 100,
        detect: 0,
        flee: false,
        ghost: false,
        color: "#66bb6a"
    },

    hunter: {
        hp: 2,
        speed: 90,
        touch: 12,
        score: 200,
        detect: 10,
        flee: true,
        ghost: false,
        color: "#e53935"
    },

    ghost: {
        hp: 2,
        speed: 72,
        touch: 10,
        score: 250,
        detect: 12,
        flee: false,
        ghost: true,
        color: "#ab47bc"
    }
};

export const EMPTY = 0;
export const WALL = 1;
export const BLOCK = 2;

export const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
];

export const idx = (x, y) => y * COLS + x;

export const inB = (x, y) =>
    x >= 0 && y >= 0 && x < COLS && y < ROWS;

export const rnd = (array) =>
    array[Math.floor(Math.random() * array.length)];

export const clamp = (value, min = -1, max = 1) =>
    Math.max(min, Math.min(max, value));