const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const T = 40, COLS = 60, ROWS = 45, AW = 20, AH = 15, N = COLS * ROWS;
const CONFIG = {
    ACTIVATION_THRESHOLD: 120,
    PLAYER_SPEED: 170, MAX_HP: 100, MAX_BOMBS: 2, START_POWER: 2, MAX_POWER: 8,
    FUSE: 2.4, FLAME: 0.5, BOMB_DAMAGE: 30, INVULN: 1.3, HEAL: 30,
    BLOCK_DENSITY: 0.38, ITEM_CHANCE: 0.16, NPCS_PER_AREA: 1
};
const MON = {
    slime:  { hp: 1, speed: 55, touch: 8, score: 100, detect: 0,  flee: false, ghost: false, color: "#66bb6a" },
    hunter: { hp: 2, speed: 90, touch: 12, score: 200, detect: 10, flee: true,  ghost: false, color: "#e53935" },
    ghost:  { hp: 2, speed: 72, touch: 10, score: 250, detect: 12, flee: false, ghost: true,  color: "#ab47bc" }
};
const EMPTY = 0, WALL = 1, BLOCK = 2;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

let grid, hidden, areas, bombs, bombMap, flame, danger, player, state, score, stats, frame, gameTime;
let miniDirty = true;
const keys = {};
const bot = { on: false, state: "-", path: [], move: null, timer: 0, lastTile: -1, stuck: 0, atk: { key: "", t: -99 }, lastKill: 0, pick: null };
const ui = { debug: false, speed: 1 };
const touch = { ix: 0, iy: 0 };
const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

const idx = (x, y) => y * COLS + x;
const inB = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const areaOf = (tx, ty) => areas[Math.floor(ty / AH) * 3 + Math.floor(tx / AW)];
const allMonsters = () => areas.flatMap((a) => a.monsters);
const allNpcs = () => areas.flatMap((a) => a.npcs);

function newGame() {
    grid = new Uint8Array(N); hidden = new Map(); bombs = []; bombMap = new Array(N).fill(null);
    flame = new Float32Array(N); danger = new Float32Array(N).fill(Infinity);
    areas = []; state = "playing"; score = 0; frame = 0; gameTime = 0; miniDirty = true;
    stats = { kills: 0, blocks: 0, damage: 0 };
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        areas.push({ id: areas.length + 1, x: c * AW * T, y: r * AH * T, width: AW * T, height: AH * T, active: false, items: [], monsters: [], npcs: [] });
    }
    const sx = 29, sy = 23;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0)) grid[i] = WALL;
        else if (Math.max(Math.abs(x - sx), Math.abs(y - sy)) > 2 && Math.random() < CONFIG.BLOCK_DENSITY) {
            grid[i] = BLOCK;
            if (Math.random() < CONFIG.ITEM_CHANCE) hidden.set(i, Math.random() < 0.5 ? "health" : "power");
        }
    }
    player = { x: (sx + 0.5) * T, y: (sy + 0.5) * T, tx: sx, ty: sy, hp: CONFIG.MAX_HP, power: CONFIG.START_POWER, invuln: 0, input: { ix: 0, iy: 0, bomb: false } };
    areas.forEach((a) => {
        ["slime", "hunter", "ghost"].forEach((t) => spawnWalker(a, "monster", t));
        for (let k = 0; k < CONFIG.NPCS_PER_AREA; k++) spawnWalker(a, "npc", "villager");
    });
    bot.path = []; bot.move = null; bot.lastTile = -1; bot.atk = { key: "", t: -99 }; bot.lastKill = 0; bot.lastKills = 0; bot.pick = null;
    updateActive();
}

function spawnWalker(a, kind, type) {
    for (let tries = 0; tries < 500; tries++) {
        const tx = Math.floor(a.x / T) + 1 + Math.floor(Math.random() * (AW - 2));
        const ty = Math.floor(a.y / T) + 1 + Math.floor(Math.random() * (AH - 2));
        if (grid[idx(tx, ty)] === WALL || Math.abs(tx - 29) + Math.abs(ty - 23) < 9) continue;
        grid[idx(tx, ty)] = EMPTY;
        DIRS.forEach(([dx, dy]) => { if (grid[idx(tx + dx, ty + dy)] === BLOCK) grid[idx(tx + dx, ty + dy)] = EMPTY; });
        const w = { kind, type, x: (tx + 0.5) * T, y: (ty + 0.5) * T, tx, ty, nx: tx, ny: ty, moving: false, dir: rnd(DIRS),
            hp: kind === "monster" ? MON[type].hp : 1, hurt: 0, path: [], repath: 0, state: "PATRULHA", area: a, stamp: 0, thanked: false, bubble: 0 };
        a[kind === "monster" ? "monsters" : "npcs"].push(w);
        return;
    }
}

function updateActive() {
    const col = Math.floor(player.x / (AW * T)), row = Math.floor(player.y / (AH * T));
    areas.forEach((a) => (a.active = false));
    const cur = areas[row * 3 + col]; if (!cur) return;
    player.area = cur; cur.active = true;
    const rx = player.x - cur.x, ry = player.y - cur.y, th = CONFIG.ACTIVATION_THRESHOLD;
    if (ry < th && row > 0) areas[(row - 1) * 3 + col].active = true;
    if (ry > cur.height - th && row < 2) areas[(row + 1) * 3 + col].active = true;
    if (rx < th && col > 0) areas[row * 3 + col - 1].active = true;
    if (rx > cur.width - th && col < 2) areas[row * 3 + col + 1].active = true;
}

function bfs(sx, sy, pass, maxD, goal) {
    const dist = new Int16Array(N).fill(-1), par = new Int32Array(N).fill(-1), q = [idx(sx, sy)];
    dist[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
        const c = q[h], x = c % COLS, y = (c / COLS) | 0, d = dist[c];
        if (goal && goal(x, y, d)) return { dist, par, found: c };
        if (d >= maxD) continue;
        for (const [dx, dy] of DIRS) {
            const nx = x + dx, ny = y + dy;
            if (!inB(nx, ny)) continue;
            const ni = idx(nx, ny);
            if (dist[ni] >= 0 || !pass(nx, ny, d + 1)) continue;
            dist[ni] = d + 1; par[ni] = c; q.push(ni);
        }
    }
    return { dist, par, found: -1 };
}
function firstStep(par, from, to) {
    let c = to, prev = -1;
    while (c !== from) { prev = c; c = par[c]; if (c < 0) return null; }
    return prev >= 0 ? [prev % COLS, (prev / COLS) | 0] : null;
}
function heapPush(a, f, v) {
    a.push([f, v]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
}
function heapPop(a) {
    const top = a[0], last = a.pop();
    if (a.length) {
        a[0] = last; let i = 0;
        for (;;) {
            const l = 2 * i + 1, r = l + 1; let m = i;
            if (l < a.length && a[l][0] < a[m][0]) m = l;
            if (r < a.length && a[r][0] < a[m][0]) m = r;
            if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
    }
    return top;
}

function astar(sx, sy, gx, gy, cost, maxExp = 3000) {
    const g = new Float32Array(N).fill(Infinity), par = new Int32Array(N).fill(-1), closed = new Uint8Array(N), open = [];
    const s = idx(sx, sy), goal = idx(gx, gy), h = (x, y) => Math.abs(x - gx) + Math.abs(y - gy);
    g[s] = 0; heapPush(open, h(sx, sy), s);
    let exp = 0;
    while (open.length && exp++ < maxExp) {
        const c = heapPop(open)[1];
        if (closed[c]) continue; closed[c] = 1;
        if (c === goal) {
            const path = []; for (let k = c; k !== s; k = par[k]) path.push([k % COLS, (k / COLS) | 0]);
            return path.reverse();
        }
        const x = c % COLS, y = (c / COLS) | 0;
        for (const [dx, dy] of DIRS) {
            const nx = x + dx, ny = y + dy;
            if (!inB(nx, ny)) continue;
            const ni = idx(nx, ny), k = cost(nx, ny);
            if (k === Infinity || closed[ni]) continue;
            const ng = g[c] + k;
            if (ng < g[ni]) { g[ni] = ng; par[ni] = c; heapPush(open, ng + h(nx, ny), ni); }
        }
    }
    return null;
}

function blast(x, y, p) {
    const cells = [idx(x, y)];
    for (const [dx, dy] of DIRS) for (let k = 1; k <= p; k++) {
        const nx = x + dx * k, ny = y + dy * k;
        if (!inB(nx, ny) || grid[idx(nx, ny)] === WALL) break;
        cells.push(idx(nx, ny));
        if (grid[idx(nx, ny)] === BLOCK) break;
    }
    return cells;
}

function computeDanger(extra) {
    const d = new Float32Array(N).fill(Infinity);
    const bs = bombs.map((b) => ({ x: b.x, y: b.y, p: b.power, t: b.timer }));
    if (extra) bs.push({ ...extra });
    const cells = bs.map((b) => blast(b.x, b.y, b.p));
    for (let ch = true; ch;) {
        ch = false;
        bs.forEach((b, i) => bs.forEach((o, j) => {
            if (i !== j && o.t > b.t && cells[i].includes(idx(o.x, o.y))) { o.t = b.t; ch = true; }
        }));
    }
    bs.forEach((b, i) => cells[i].forEach((c) => { if (b.t < d[c]) d[c] = b.t; }));
    for (let i = 0; i < N; i++) if (flame[i] > 0) d[i] = 0;
    return d;
}

function escapePath(x, y, extra, avoid) {
    const d = computeDanger(extra), tt = (T / CONFIG.PLAYER_SPEED) * 1.15;
    const occ = new Set();
    if (avoid) allMonsters().forEach((m) => { if (Math.abs(m.tx - x) + Math.abs(m.ty - y) < 14) occ.add(idx(m.tx, m.ty)); });
    const r = bfs(x, y, (nx, ny, k) => {
        const i = idx(nx, ny);
        return grid[i] === EMPTY && !bombMap[i] && !occ.has(i) && !(extra && nx === extra.x && ny === extra.y) && k * tt + 0.1 < d[i];
    }, 12, (cx, cy) => d[idx(cx, cy)] === Infinity && !occ.has(idx(cx, cy)));
    return { r, d };
}

function walkable(x, y, ghost) {
    if (!inB(x, y)) return false;
    const i = idx(x, y);
    return grid[i] !== WALL && (grid[i] !== BLOCK || ghost) && !bombMap[i] && flame[i] <= 0;
}
function go(w, x, y) { w.nx = x; w.ny = y; w.moving = true; w.dir = [x - w.tx, y - w.ty]; }
function moveWalker(w, dt, speed, brain) {
    w.hurt = Math.max(0, w.hurt - dt); w.repath -= dt; w.bubble = Math.max(0, w.bubble - dt);
    let b = speed * dt;
    for (let k = 0; k < 4 && b > 0; k++) {
        if (!w.moving) { brain(w); if (!w.moving) return; }
        const cx = (w.nx + 0.5) * T, cy = (w.ny + 0.5) * T, dx = cx - w.x, dy = cy - w.y, d = Math.hypot(dx, dy);
        if (d <= b) {
            w.x = cx; w.y = cy; b -= d; w.tx = w.nx; w.ty = w.ny; w.moving = false;
            const a = areaOf(w.tx, w.ty), list = w.kind === "npc" ? "npcs" : "monsters";
            if (a !== w.area) { w.area[list].splice(w.area[list].indexOf(w), 1); a[list].push(w); w.area = a; }
        } else { w.x += (dx / d) * b; w.y += (dy / d) * b; b = 0; }
    }
}
function wander(w, ghost) {
    const opts = DIRS.filter(([dx, dy]) => walkable(w.tx + dx, w.ty + dy, ghost) && danger[idx(w.tx + dx, w.ty + dy)] > 1.2);
    if (!opts.length) return;
    const fwd = opts.find((d) => d[0] === w.dir[0] && d[1] === w.dir[1]);
    const noBack = opts.filter((d) => !(d[0] === -w.dir[0] && d[1] === -w.dir[1]));
    const p = fwd && Math.random() < 0.75 ? fwd : rnd(noBack.length ? noBack : opts);
    go(w, w.tx + p[0], w.ty + p[1]);
}
function fleeBomb(w, ghost) {
    const i = idx(w.tx, w.ty);
    const r = bfs(w.tx, w.ty, (x, y) => walkable(x, y, ghost) && danger[idx(x, y)] > 0.4, 8, (x, y) => danger[idx(x, y)] === Infinity);
    const s = r.found >= 0 ? firstStep(r.par, i, r.found) : null;
    if (s) go(w, s[0], s[1]);
    return !!s;
}

function monsterBrain(m) {
    const d = MON[m.type];
    if (d.flee && danger[idx(m.tx, m.ty)] < 3 && fleeBomb(m, d.ghost)) { m.state = "FUGA"; return; }
    if (d.detect && state === "playing") {
        const dist = Math.abs(player.tx - m.tx) + Math.abs(player.ty - m.ty);
        if (dist <= d.detect) {
            if (m.repath <= 0 || !m.path.length) {
                m.path = astar(m.tx, m.ty, player.tx, player.ty, (x, y) => {
                    if (x === player.tx && y === player.ty) return 1;
                    if (!walkable(x, y, d.ghost) || danger[idx(x, y)] < 1.5) return Infinity;
                    return grid[idx(x, y)] === BLOCK ? 3 : 1;
                }, 900) || [];
                m.repath = 0.5;
            }
            if (m.path.length) {
                const [x, y] = m.path.shift();
                if ((x === player.tx && y === player.ty) || walkable(x, y, d.ghost)) { m.state = "PERSEGUIR"; return go(m, x, y); }
                m.path = [];
            }
        }
    }
    m.state = "PATRULHA"; wander(m, d.ghost);
}

function npcBrain(n) {
    if (danger[idx(n.tx, n.ty)] < 3 && fleeBomb(n, false)) { n.state = "FUGA"; return; }
    let near = null, nd = 4;
    allMonsters().forEach((m) => { const dd = Math.abs(m.tx - n.tx) + Math.abs(m.ty - n.ty); if (dd < nd) { nd = dd; near = m; } });
    if (near) {
        let best = null, bd = nd;
        DIRS.forEach(([dx, dy]) => {
            const x = n.tx + dx, y = n.ty + dy;
            const dd = Math.abs(near.tx - x) + Math.abs(near.ty - y);
            if (walkable(x, y, false) && dd > bd) { bd = dd; best = [x, y]; }
        });
        if (best) { n.state = "FUGA"; return go(n, best[0], best[1]); }
    }
    n.state = "PASSEIO"; wander(n, false);
}

function solidAt(x, y) {
    const h = 13;
    for (const [ox, oy] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
        const tx = Math.floor((x + ox) / T), ty = Math.floor((y + oy) / T);
        if (!inB(tx, ty) || grid[idx(tx, ty)] !== EMPTY) return true;
        const b = bombMap[idx(tx, ty)];
        if (b && !b.pass) return true;
    }
    return false;
}
function tryMove(dx, dy) {
    const p = player;
    if (!solidAt(p.x + dx, p.y + dy)) { p.x += dx; p.y += dy; return; }

    if (dx) { const off = (Math.floor(p.y / T) + 0.5) * T - p.y, s = Math.sign(off) * Math.min(Math.abs(off), Math.abs(dx)); if (Math.abs(off) > 0.01 && Math.abs(off) <= 14 && !solidAt(p.x, p.y + s)) p.y += s; }
    if (dy) { const off = (Math.floor(p.x / T) + 0.5) * T - p.x, s = Math.sign(off) * Math.min(Math.abs(off), Math.abs(dy)); if (Math.abs(off) > 0.01 && Math.abs(off) <= 14 && !solidAt(p.x + s, p.y)) p.x += s; }
}
function canBomb() { return bombs.length < CONFIG.MAX_BOMBS && !bombMap[idx(player.tx, player.ty)] && flame[idx(player.tx, player.ty)] <= 0; }
function placeBomb() {
    if (!canBomb()) return;
    const b = { x: player.tx, y: player.ty, timer: CONFIG.FUSE, power: player.power, pass: true };
    bombs.push(b); bombMap[idx(b.x, b.y)] = b; danger = computeDanger();
}
function hurtPlayer(dmg) {
    if (player.invuln > 0 || state !== "playing") return;
    player.hp -= dmg; player.invuln = CONFIG.INVULN; stats.damage += dmg;
    if (player.hp <= 0) { player.hp = 0; state = "lost"; }
}
function updatePlayer(dt) {
    const p = player; p.invuln = Math.max(0, p.invuln - dt);
    let ix = p.input.ix, iy = p.input.iy;
    if (!bot.on) {
        ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + touch.ix;
        iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + touch.iy;
    }
    const len = Math.hypot(ix, iy); if (len > 1) { ix /= len; iy /= len; }
    if (ix) tryMove(ix * CONFIG.PLAYER_SPEED * dt, 0);
    if (iy) tryMove(0, iy * CONFIG.PLAYER_SPEED * dt);
    p.tx = Math.floor(p.x / T); p.ty = Math.floor(p.y / T);
    if (p.input.bomb) { placeBomb(); p.input.bomb = false; }
    bombs.forEach((b) => {
        if (b.pass && (Math.abs(p.x - (b.x + 0.5) * T) >= T / 2 + 13 || Math.abs(p.y - (b.y + 0.5) * T) >= T / 2 + 13)) b.pass = false;
    });
}
function explode(b) {
    bombs.splice(bombs.indexOf(b), 1); bombMap[idx(b.x, b.y)] = null;
    blast(b.x, b.y, b.power).forEach((c) => {
        flame[c] = CONFIG.FLAME;
        if (bombMap[c]) bombMap[c].timer = 0;
        if (grid[c] === BLOCK) {
            grid[c] = EMPTY; score += 10; stats.blocks++; miniDirty = true;
            if (hidden.has(c)) { areaOf(c % COLS, (c / COLS) | 0).items.push({ type: hidden.get(c), x: c % COLS, y: (c / COLS) | 0 }); hidden.delete(c); }
        }
    });
}
function updateBombs(dt) {
    bombs.forEach((b) => (b.timer -= dt));
    let b; while ((b = bombs.find((q) => q.timer <= 0))) explode(b);
    for (let i = 0; i < N; i++) if (flame[i] > 0) flame[i] = Math.max(0, flame[i] - dt);
    danger = computeDanger();
}
function killMonster(m) {
    m.area.monsters.splice(m.area.monsters.indexOf(m), 1);
    score += MON[m.type].score; stats.kills++;
}
function applyFlames() {
    if (flame[idx(player.tx, player.ty)] > 0) hurtPlayer(CONFIG.BOMB_DAMAGE);
    allMonsters().forEach((m) => {
        if (flame[idx(Math.floor(m.x / T), Math.floor(m.y / T))] > 0 && m.hurt <= 0) { m.hp--; m.hurt = 0.6; if (m.hp <= 0) killMonster(m); }
    });
    allNpcs().forEach((n) => {
        if (flame[idx(Math.floor(n.x / T), Math.floor(n.y / T))] > 0) { n.area.npcs.splice(n.area.npcs.indexOf(n), 1); score -= 150; }
    });
}
function touches() {
    allMonsters().forEach((m) => { if (Math.hypot(m.x - player.x, m.y - player.y) < 28) hurtPlayer(MON[m.type].touch); });
    allNpcs().forEach((n) => {
        if (n.thanked || Math.hypot(n.x - player.x, n.y - player.y) > 32) return;
        n.thanked = true; n.bubble = 2; score += 100;
        if (player.hp < CONFIG.MAX_HP && (Math.random() < 0.5 || player.power >= CONFIG.MAX_POWER)) player.hp = Math.min(CONFIG.MAX_HP, player.hp + CONFIG.HEAL);
        else if (player.power < CONFIG.MAX_POWER) player.power++;
    });
    areas.forEach((a) => {
        a.items = a.items.filter((it) => {
            if (Math.abs(player.x - (it.x + 0.5) * T) > 22 || Math.abs(player.y - (it.y + 0.5) * T) > 22) return true;
            if (it.type === "health") player.hp = Math.min(CONFIG.MAX_HP, player.hp + CONFIG.HEAL);
            else player.power = Math.min(CONFIG.MAX_POWER, player.power + 1);
            score += 25; return false;
        });
    });
}

function bombValue(x, y) {
    let v = 0;
    const cells = blast(x, y, player.power), set = new Set(cells);
    cells.forEach((c) => { if (grid[c] === BLOCK) v += 3; });
    allMonsters().forEach((m) => { if (set.has(idx(m.tx, m.ty))) v += 40; });
    allNpcs().forEach((n) => { if (set.has(idx(n.tx, n.ty))) v -= 100; });
    return v;
}
function safeToBomb(x, y) {
    const e = { x, y, p: player.power, t: CONFIG.FUSE };
    return escapePath(x, y, e, true).r.found >= 0;
}
function botThink() {
    const p = player, x = p.tx, y = p.ty, i = idx(x, y);
    bot.move = null; bot.path = [];
    if (danger[i] < Infinity) {
        bot.state = "ESCAPAR";
        let { r } = escapePath(x, y, null, true);
        if (r.found < 0) r = escapePath(x, y, null, false).r;
        let s = r.found >= 0 ? firstStep(r.par, i, r.found) : null;
        if (!s) {
            let bt = danger[i];
            DIRS.forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (inB(nx, ny) && grid[idx(nx, ny)] === EMPTY && !bombMap[idx(nx, ny)] && danger[idx(nx, ny)] > bt) { bt = danger[idx(nx, ny)]; s = [nx, ny]; } });
        }
        bot.move = s; return;
    }
    const mons = allMonsters();
    const r = bfs(x, y, (nx, ny) => grid[idx(nx, ny)] === EMPTY && !bombMap[idx(nx, ny)] && danger[idx(nx, ny)] === Infinity, 20);
    const near = mons.filter((m) => r.dist[idx(m.tx, m.ty)] >= 0).map((m) => [r.dist[idx(m.tx, m.ty)], m]).sort((a, b) => a[0] - b[0])[0];
    const can = canBomb(), key = x + "," + y;
    if (can && bombValue(x, y) >= 25 && !(bot.atk.key === key && gameTime - bot.atk.t < 12 && !(near && near[0] <= 2)) && safeToBomb(x, y)) {
        bot.atk = { key, t: gameTime }; bot.state = "ATACAR"; p.input.bomb = true; return;
    }
    if (near && near[0] <= (p.hp < 50 ? 5 : 3)) {
        const close = mons.filter((m) => Math.abs(m.tx - x) + Math.abs(m.ty - y) <= 8);
        const md = (cx, cy) => Math.min(...close.map((m) => Math.abs(m.tx - cx) + Math.abs(m.ty - cy)));
        const rr = bfs(x, y, (nx, ny) => grid[idx(nx, ny)] === EMPTY && !bombMap[idx(nx, ny)] && danger[idx(nx, ny)] === Infinity && md(nx, ny) >= 1, 8);
        let bestC = null, bs = md(x, y) * 2;
        for (let c = 0; c < N; c++) {
            if (rr.dist[c] < 0) continue;
            const sc = md(c % COLS, (c / COLS) | 0) * 2 - rr.dist[c] * 0.4;
            if (sc > bs) { bs = sc; bestC = c; }
        }
        const s = bestC !== null ? firstStep(rr.par, i, bestC) : null;
        if (s) { bot.state = "DESVIAR"; bot.move = s; return; }
    }

    let best = null, bu = 1.2;
    areas.forEach((a) => {
        a.items.forEach((it) => {
            const d = r.dist[idx(it.x, it.y)]; if (d < 0) return;
            const v = it.type === "health" ? (p.hp < 70 ? 60 : 12) : (p.power < 6 ? 30 : 0);
            if (v / (d + 3) > bu) { bu = v / (d + 3); best = [it.x, it.y]; }
        });
        a.npcs.forEach((n) => {
            const d = r.dist[idx(n.tx, n.ty)]; if (d < 0 || n.thanked) return;
            if (35 / (d + 3) > bu) { bu = 35 / (d + 3); best = [n.tx, n.ty]; }
        });
    });
    if (best) { const s = firstStep(r.par, i, idx(best[0], best[1])); if (s) { bot.state = "COLETAR"; bot.move = s; return; } }

    if (!mons.length) { bot.state = "FIM"; return; }
    if (stats.kills !== bot.lastKills) { bot.lastKills = stats.kills; bot.lastKill = gameTime; }
    let order = mons.map((m) => [Math.abs(m.tx - x) + Math.abs(m.ty - y), m]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    if (gameTime - bot.lastKill > 40) {
        if (!bot.pick || !mons.includes(bot.pick) || gameTime - bot.pickT > 20) { bot.pick = rnd(mons); bot.pickT = gameTime; }
        order = [[0, bot.pick]];
    }
    let path = null;
    for (const [, tgt] of order) {
        path = astar(x, y, tgt.tx, tgt.ty, (cx, cy) => {
            const k = idx(cx, cy);
            if (cx === tgt.tx && cy === tgt.ty) return 1;
            if (grid[k] === WALL || bombMap[k] || danger[k] < Infinity) return Infinity;
            return grid[k] === BLOCK ? 6 : 1;
        }, 4000);
        if (path && path.length) break;
    }
    if (!path || !path.length) { bot.state = "AGUARDAR (sem rota)"; return; }
    bot.path = path;
    const nxt = path[0];
    if (grid[idx(nxt[0], nxt[1])] === BLOCK) {
        if (can && safeToBomb(x, y)) { bot.state = "ABRIR CAMINHO"; p.input.bomb = true; } else bot.state = can ? "AGUARDAR (sem fuga)" : "AGUARDAR (bombas)";
        return;
    }
    bot.state = "CAÇAR"; bot.move = nxt;
}
function botUpdate(dt) {
    const p = player, tile = idx(p.tx, p.ty);
    bot.timer -= dt; bot.stuck += dt;
    if (tile !== bot.lastTile) { bot.lastTile = tile; bot.timer = 0; bot.stuck = 0; }
    if (bot.timer <= 0) { bot.timer = 0.12; botThink(); }
    if (bot.stuck > 4 && !bombs.length) {
        const o = DIRS.map(([dx, dy]) => [p.tx + dx, p.ty + dy]).filter(([x, y]) => inB(x, y) && grid[idx(x, y)] === EMPTY && !bombMap[idx(x, y)]);
        if (o.length) bot.move = rnd(o);
        bot.timer = 0.5; bot.stuck = 0; bot.state = "DESTRAVAR";
    }

    const cx = (p.tx + 0.5) * T, cy = (p.ty + 0.5) * T;
    let ix = 0, iy = 0;
    const dx = bot.move ? bot.move[0] - p.tx : 0, dy = bot.move ? bot.move[1] - p.ty : 0;
    if (Math.abs(dx) + Math.abs(dy) !== 1) { ix = clamp((cx - p.x) / 6); iy = clamp((cy - p.y) / 6); }
    else if (dx) { const off = cy - p.y; iy = clamp(off / 4); if (Math.abs(off) <= 6) ix = dx; }
    else { const off = cx - p.x; ix = clamp(off / 4); if (Math.abs(off) <= 6) iy = dy; }
    p.input.ix = ix; p.input.iy = iy;
}

function update(dt) {
    if (state !== "playing") return;
    frame++; gameTime += dt;
    if (bot.on) botUpdate(dt);
    updatePlayer(dt); updateActive(); updateBombs(dt); applyFlames();
    areas.forEach((a) => {
        if (!a.active) return;
        [...a.monsters].forEach((m) => { if (m.stamp !== frame) { m.stamp = frame; moveWalker(m, MON[m.type].speed, dt, monsterBrain); } });
        [...a.npcs].forEach((n) => { if (n.stamp !== frame) { n.stamp = frame; moveWalker(n, 50, dt, npcBrain); } });
    });
    touches();
    if (!allMonsters().length) { state = "won"; score += Math.max(0, Math.round(3000 - gameTime * 5)); }
}

const camera = { x: 0, y: 0 };
const mini = document.createElement("canvas"); mini.width = COLS * 3; mini.height = ROWS * 3;
function updateCamera() {
    camera.x = clamp(player.x - canvas.width / 2, 0, COLS * T - canvas.width);
    camera.y = clamp(player.y - canvas.height / 2, 0, ROWS * T - canvas.height);
}
function heart(x, y, s, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y - s * 0.1, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.25);
    ctx.bezierCurveTo(x - s * 0.5, y + s * 0.55, x, y + s * 0.7, x, y + s * 0.9);
    ctx.bezierCurveTo(x, y + s * 0.7, x + s * 0.5, y + s * 0.55, x + s * 0.5, y + s * 0.25);
    ctx.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y - s * 0.1, x, y + s * 0.3); ctx.fill();
}
function drawTiles() {
    ctx.fillStyle = "#0d1b2a"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const x0 = Math.max(0, Math.floor(camera.x / T)), y0 = Math.max(0, Math.floor(camera.y / T));
    const x1 = Math.min(COLS - 1, Math.ceil((camera.x + canvas.width) / T)), y1 = Math.min(ROWS - 1, Math.ceil((camera.y + canvas.height) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = idx(x, y), sx = x * T - camera.x, sy = y * T - camera.y, act = areaOf(x, y).active, c = (x + y) % 2;
        ctx.fillStyle = act ? (c ? "#1b263b" : "#20304a") : (c ? "#111d2e" : "#15233a");
        ctx.fillRect(sx, sy, T, T);
        if (grid[i] === WALL) {
            ctx.fillStyle = "#415a77"; ctx.fillRect(sx, sy, T, T);
            ctx.fillStyle = "#778da9"; ctx.fillRect(sx, sy, T, 5); ctx.fillRect(sx, sy, 5, T);
            ctx.fillStyle = "#1b263b"; ctx.fillRect(sx + T - 5, sy, 5, T); ctx.fillRect(sx, sy + T - 5, T, 5);
        } else if (grid[i] === BLOCK) {
            ctx.fillStyle = act ? "#a1672f" : "#6e4723"; ctx.fillRect(sx + 1, sy + 1, T - 2, T - 2);
            ctx.strokeStyle = "#5a3818"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(sx, sy + T / 2); ctx.lineTo(sx + T, sy + T / 2); ctx.moveTo(sx + T / 2, sy); ctx.lineTo(sx + T / 2, sy + T / 2);
            ctx.moveTo(sx + T / 4, sy + T / 2); ctx.lineTo(sx + T / 4, sy + T); ctx.moveTo(sx + 3 * T / 4, sy + T / 2); ctx.lineTo(sx + 3 * T / 4, sy + T); ctx.stroke();
        }
        if (ui.debug && danger[i] < Infinity) { ctx.fillStyle = `rgba(244,67,54,${danger[i] < 1 ? 0.5 : 0.25})`; ctx.fillRect(sx, sy, T, T); }
        if (flame[i] > 0) {
            ctx.fillStyle = `rgba(255,152,0,${0.5 + flame[i]})`; ctx.fillRect(sx + 3, sy + 3, T - 6, T - 6);
            ctx.fillStyle = "rgba(255,235,59,0.9)"; ctx.fillRect(sx + 11, sy + 11, T - 22, T - 22);
        }
    }
    areas.forEach((a) => {
        const sx = a.x - camera.x, sy = a.y - camera.y;
        ctx.strokeStyle = a.active ? "#00b4d8" : "#415a77"; ctx.lineWidth = 2; ctx.strokeRect(sx, sy, a.width, a.height);
        ctx.fillStyle = a.active ? "#90e0ef" : "#6c757d"; ctx.font = "12px Arial";
        ctx.fillText(`Área ${a.id} [${a.active ? "ATIVA" : "INATIVA"}]`, sx + 48, sy + 28);
    });
}
function drawEntities() {
    areas.forEach((a) => a.items.forEach((it) => {
        const sx = it.x * T - camera.x, sy = it.y * T - camera.y, cx = sx + T / 2, cy = sy + T / 2;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.fill();
        if (it.type === "health") heart(cx, cy - 8, 20, "#e53935");
        else {
            ctx.fillStyle = "#ff6f00"; ctx.beginPath(); ctx.moveTo(cx, cy - 11);
            ctx.quadraticCurveTo(cx + 12, cy, cx + 6, cy + 9); ctx.quadraticCurveTo(cx, cy + 14, cx - 6, cy + 9); ctx.quadraticCurveTo(cx - 12, cy, cx, cy - 11); ctx.fill();
            ctx.fillStyle = "#ffeb3b"; ctx.beginPath(); ctx.arc(cx, cy + 4, 4, 0, 7); ctx.fill();
        }
    }));
    bombs.forEach((b) => {
        const cx = b.x * T - camera.x + T / 2, cy = b.y * T - camera.y + T / 2, pulse = 1 + 0.12 * Math.sin(b.timer * 14);
        ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(cx, cy + 2, 14 * pulse, 0, 7); ctx.fill();
        ctx.fillStyle = "#555"; ctx.beginPath(); ctx.arc(cx - 4, cy - 3, 4, 0, 7); ctx.fill();
        ctx.strokeStyle = "#ccc"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + 6, cy - 10); ctx.lineTo(cx + 11, cy - 16); ctx.stroke();
        ctx.fillStyle = b.timer % 0.3 < 0.15 ? "#ffeb3b" : "#ff5722"; ctx.beginPath(); ctx.arc(cx + 11, cy - 16, 3.5, 0, 7); ctx.fill();
    });
    allNpcs().forEach((n) => {
        const x = n.x - camera.x, y = n.y - camera.y;
        ctx.fillStyle = n.thanked ? "#78909c" : "#42a5f5"; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
        ctx.fillStyle = "#5d4037"; ctx.fillRect(x - 15, y - 14, 30, 5); ctx.fillRect(x - 9, y - 22, 18, 9);
        ctx.fillStyle = "#fff"; ctx.fillRect(x - 6, y - 3, 4, 4); ctx.fillRect(x + 3, y - 3, 4, 4);
        if (!n.thanked) { ctx.fillStyle = "#ffeb3b"; ctx.font = "bold 14px Arial"; ctx.textAlign = "center"; ctx.fillText("!", x, y - 26); ctx.textAlign = "left"; }
        if (n.bubble > 0) { ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center"; ctx.fillText("Obrigado!", x, y - 28); ctx.textAlign = "left"; }
    });
    allMonsters().forEach((m) => {
        const x = m.x - camera.x, y = m.y - camera.y, d = MON[m.type];
        ctx.globalAlpha = m.hurt > 0 && Math.floor(m.hurt * 20) % 2 ? 0.4 : (m.type === "ghost" ? 0.8 : 1);
        ctx.fillStyle = d.color;
        if (m.type === "slime") { ctx.beginPath(); ctx.ellipse(x, y + 4, 15, 11, 0, Math.PI, 0); ctx.rect(x - 15, y + 4, 30, 8); ctx.fill(); }
        else if (m.type === "hunter") {
            ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x - 12, y - 8); ctx.lineTo(x - 8, y - 22); ctx.lineTo(x - 3, y - 11); ctx.moveTo(x + 12, y - 8); ctx.lineTo(x + 8, y - 22); ctx.lineTo(x + 3, y - 11); ctx.fill();
        } else {
            ctx.beginPath(); ctx.arc(x, y - 2, 14, Math.PI, 0); ctx.lineTo(x + 14, y + 14); ctx.lineTo(x + 7, y + 8); ctx.lineTo(x, y + 14); ctx.lineTo(x - 7, y + 8); ctx.lineTo(x - 14, y + 14); ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.fillRect(x - 8, y - 5, 5, 6); ctx.fillRect(x + 3, y - 5, 5, 6);
        ctx.fillStyle = m.state === "PERSEGUIR" ? "#f00" : "#000"; ctx.fillRect(x - 6, y - 3, 2, 3); ctx.fillRect(x + 5, y - 3, 2, 3);
        if (d.hp > 1) { ctx.fillStyle = "#000"; ctx.fillRect(x - 12, y - 24, 24, 4); ctx.fillStyle = "#4caf50"; ctx.fillRect(x - 12, y - 24, 24 * m.hp / d.hp, 4); }
        if (ui.debug) { ctx.fillStyle = "#fff"; ctx.font = "9px Arial"; ctx.textAlign = "center"; ctx.fillText(m.state, x, y + 26); ctx.textAlign = "left"; }
    });
    if (ui.debug && bot.on) {
        ctx.fillStyle = "rgba(0,229,255,0.8)";
        bot.path.forEach(([x, y]) => ctx.fillRect(x * T - camera.x + 16, y * T - camera.y + 16, 8, 8));
    }
}
function drawPlayer() {
    const x = player.x - camera.x, y = player.y - camera.y;
    if (player.invuln > 0 && Math.floor(player.invuln * 12) % 2) return;
    ctx.fillStyle = bot.on ? "#00e5ff" : "#2962ff"; ctx.beginPath(); ctx.arc(x, y - 3, 15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillRect(x - 12, y - 3, 24, 16);
    ctx.fillStyle = "#ffcc80"; ctx.beginPath(); ctx.arc(x, y + 1, 10, 0, 7); ctx.fill();
    ctx.fillStyle = "#000"; ctx.fillRect(x - 5, y - 2, 3, 5); ctx.fillRect(x + 2, y - 2, 3, 5);
    ctx.fillStyle = "#f44336"; ctx.beginPath(); ctx.arc(x, y - 20, 3, 0, 7); ctx.fill();
}
function drawMinimap() {
    if (miniDirty) {
        const m = mini.getContext("2d"); m.fillStyle = "#0d1b2a"; m.fillRect(0, 0, mini.width, mini.height);
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            const g = grid[idx(x, y)]; if (!g) continue;
            m.fillStyle = g === WALL ? "#778da9" : "#8d5a2b"; m.fillRect(x * 3, y * 3, 3, 3);
        }
        miniDirty = false;
    }
    const ms = canvas.width < 600 ? 0.6 : 1, k = 3 * ms, w = mini.width * ms, ox = canvas.width - w - 8, oy = 8;
    ctx.globalAlpha = 0.9; ctx.drawImage(mini, ox, oy, w, mini.height * ms); ctx.globalAlpha = 1;
    areas.forEach((a) => { ctx.strokeStyle = a.active ? "#00e5ff" : "#415a77"; ctx.lineWidth = 1; ctx.strokeRect(ox + a.x / T * k, oy + a.y / T * k, AW * k, AH * k); });
    const dot = Math.max(3, 4 * ms);
    ctx.fillStyle = "#f44336"; allMonsters().forEach((m) => ctx.fillRect(ox + m.tx * k, oy + m.ty * k, dot, dot));
    ctx.fillStyle = "#42a5f5"; allNpcs().forEach((n) => ctx.fillRect(ox + n.tx * k, oy + n.ty * k, dot, dot));
    ctx.fillStyle = "#fff"; ctx.fillRect(ox + player.tx * k - 1, oy + player.ty * k - 1, dot + 2, dot + 2);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(ox + camera.x / T * k, oy + camera.y / T * k, canvas.width / T * k, canvas.height / T * k);
}
function drawHUD() {
    const nar = canvas.width < 600, pw = nar ? 172 : 235, fs = nar ? 11 : 13;
    ctx.fillStyle = "rgba(13,27,42,0.85)"; ctx.fillRect(8, 8, pw, nar ? 112 : 128);
    ctx.fillStyle = "#fff"; ctx.font = `bold ${fs}px Arial`;
    ctx.fillText(`Saúde: ${Math.ceil(player.hp)} / ${CONFIG.MAX_HP}`, 16, 25);
    ctx.fillStyle = "#415a77"; ctx.fillRect(16, 30, pw - 16, 9);
    ctx.fillStyle = player.hp > 30 ? "#4caf50" : "#f44336"; ctx.fillRect(16, 30, player.hp / CONFIG.MAX_HP * (pw - 16), 9);
    ctx.fillStyle = "#ffeb3b";
    ctx.fillText(nar ? `Alcance: ${player.power}  Bombas: ${CONFIG.MAX_BOMBS - bombs.length}/${CONFIG.MAX_BOMBS}` : `Alcance da bomba: ${player.power}   Bombas: ${CONFIG.MAX_BOMBS - bombs.length}/${CONFIG.MAX_BOMBS}`, 16, 57);
    ctx.fillStyle = "#fff"; ctx.fillText(`Monstros: ${allMonsters().length}  Pontos: ${score}`, 16, nar ? 73 : 76);
    ctx.fillStyle = "#90e0ef"; ctx.font = `${fs - 1}px Arial`;
    ctx.fillText(nar ? `Áreas: ${areas.filter((a) => a.active).length}/4  Tempo: ${Math.floor(gameTime)}s` : `Áreas ativas: ${areas.filter((a) => a.active).length} / 4   Tempo: ${Math.floor(gameTime)}s`, 16, nar ? 90 : 95);
    ctx.fillStyle = bot.on ? "#00e5ff" : "#aaa";
    ctx.fillText(bot.on ? `IA: ${bot.state}` : "Modo: Humano", 16, nar ? 106 : 115);
    if (state !== "playing") {
        ctx.fillStyle = "rgba(13,27,42,0.9)"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.textAlign = "center";
        const cx = canvas.width / 2, cy = canvas.height / 2;
        ctx.fillStyle = state === "won" ? "#4caf50" : "#f44336"; ctx.font = `bold ${nar ? 30 : 42}px Arial`;
        ctx.fillText(state === "won" ? "VOCÊ VENCEU!" : "VOCÊ MORREU!", cx, cy - 20);
        ctx.fillStyle = "#fff"; ctx.font = `${nar ? 14 : 20}px Arial`;
        ctx.fillText(`Pontos: ${score} · Monstros: ${stats.kills} · Tempo: ${Math.floor(gameTime)}s`, cx, cy + 20);
        ctx.fillText(isTouch ? "Toque para reiniciar" : "Clique para reiniciar", cx, cy + 50); ctx.textAlign = "left";
    }
}

function syncButtons() {
    document.getElementById("btnBot").classList.toggle("on", bot.on);
    document.getElementById("btnDebug").classList.toggle("on", ui.debug);
    document.getElementById("btnSpeed").textContent = `Velocidade: ${ui.speed}x`;
}
const toggleBot = () => { bot.on = !bot.on; player.input.ix = player.input.iy = 0; syncButtons(); };
const toggleDebug = () => { ui.debug = !ui.debug; syncButtons(); };
const cycleSpeed = () => { ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 4 : 1; syncButtons(); };
const restart = () => newGame();
window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase(); keys[k] = true;
    if (k === " " || k.startsWith("arrow")) e.preventDefault();
    if (k === " " && !bot.on && state === "playing") player.input.bomb = true;
    if (k === "i") toggleBot(); if (k === "g") toggleDebug(); if (k === "r") restart();
});
window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener("click", () => { if (state !== "playing") restart(); });
document.getElementById("btnBot").onclick = toggleBot;
document.getElementById("btnDebug").onclick = toggleDebug;
document.getElementById("btnSpeed").onclick = cycleSpeed;
document.getElementById("btnRestart").onclick = restart;

function resize() {
    const w = Math.min(800, window.innerWidth - 16);
    const h = w >= 780 ? 600 : Math.max(260, Math.min(600, window.innerHeight - (isTouch ? 380 : 220)));
    canvas.width = Math.round(w); canvas.height = Math.round(h);
    if (player) updateCamera();
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => setTimeout(resize, 200));

const pressed = { up: false, down: false, left: false, right: false };
function syncTouch() { touch.ix = (pressed.right ? 1 : 0) - (pressed.left ? 1 : 0); touch.iy = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0); }
document.querySelectorAll("#dpad .dir").forEach((btn) => {
    const d = btn.dataset.dir, set = (v) => { pressed[d] = v; btn.classList.toggle("active", v); syncTouch(); };
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); set(true); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => btn.addEventListener(ev, () => set(false)));
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
});
const bombBtn = document.getElementById("btnBomb");
bombBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); if (!bot.on && state === "playing") player.input.bomb = true; });
bombBtn.addEventListener("contextmenu", (e) => e.preventDefault());
function showTouchControls() { document.getElementById("touch-controls").classList.toggle("show", isTouch || window.innerWidth < 700); }
window.addEventListener("resize", showTouchControls); showTouchControls();
document.addEventListener("touchmove", (e) => { if (e.target.closest("#touch-controls, #gameCanvas")) e.preventDefault(); }, { passive: false });

let last = performance.now();
function gameLoop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (let s = 0; s < ui.speed; s++) update(dt);
    updateCamera();
    drawTiles(); drawEntities(); drawPlayer(); drawMinimap(); drawHUD();
    requestAnimationFrame(gameLoop);
}
newGame(); resize(); syncButtons(); requestAnimationFrame(gameLoop);
