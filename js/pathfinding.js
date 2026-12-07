import {
    COLS,
    N,
    DIRS,
    idx,
    inB
} from "./config.js";

export function bfs(sx, sy, pass, maxD, goal) {
    const dist = new Int16Array(N).fill(-1);
    const par = new Int32Array(N).fill(-1);

    const q = [idx(sx, sy)];
    dist[q[0]] = 0;

    for (let h = 0; h < q.length; h++) {
        const c = q[h];

        const x = c % COLS;
        const y = (c / COLS) | 0;
        const d = dist[c];

        if (goal && goal(x, y, d)) {
            return {
                dist,
                par,
                found: c
            };
        }

        if (d >= maxD) continue;

        for (const [dx, dy] of DIRS) {
            const nx = x + dx;
            const ny = y + dy;

            if (!inB(nx, ny)) continue;

            const ni = idx(nx, ny);

            if (dist[ni] >= 0 || !pass(nx, ny, d + 1)) {
                continue;
            }

            dist[ni] = d + 1;
            par[ni] = c;

            q.push(ni);
        }
    }

    return {
        dist,
        par,
        found: -1
    };
}

export function firstStep(par, from, to) {
    let c = to;
    let prev = -1;

    while (c !== from) {
        prev = c;
        c = par[c];

        if (c < 0) return null;
    }

    return prev >= 0
        ? [prev % COLS, (prev / COLS) | 0]
        : null;
}

export function heapPush(array, priority, value) {
    array.push([priority, value]);

    let i = array.length - 1;

    while (i > 0) {
        const p = (i - 1) >> 1;

        if (array[p][0] <= array[i][0]) {
            break;
        }

        [array[p], array[i]] = [array[i], array[p]];

        i = p;
    }
}

export function heapPop(array) {
    const top = array[0];
    const last = array.pop();

    if (array.length) {
        array[0] = last;

        let i = 0;

        for (;;) {
            const l = 2 * i + 1;
            const r = l + 1;

            let m = i;

            if (
                l < array.length &&
                array[l][0] < array[m][0]
            ) {
                m = l;
            }

            if (
                r < array.length &&
                array[r][0] < array[m][0]
            ) {
                m = r;
            }

            if (m === i) break;

            [array[m], array[i]] = [array[i], array[m]];

            i = m;
        }
    }

    return top;
}

export function astar(
    sx,
    sy,
    gx,
    gy,
    cost,
    maxExp = 3000
) {
    const g = new Float32Array(N).fill(Infinity);
    const par = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);

    const open = [];

    const s = idx(sx, sy);
    const goal = idx(gx, gy);

    const h = (x, y) =>
        Math.abs(x - gx) + Math.abs(y - gy);

    g[s] = 0;

    heapPush(open, h(sx, sy), s);

    let exp = 0;

    while (open.length && exp++ < maxExp) {
        const c = heapPop(open)[1];

        if (closed[c]) continue;

        closed[c] = 1;

        if (c === goal) {
            const path = [];

            for (let k = c; k !== s; k = par[k]) {
                path.push([
                    k % COLS,
                    (k / COLS) | 0
                ]);
            }

            return path.reverse();
        }

        const x = c % COLS;
        const y = (c / COLS) | 0;

        for (const [dx, dy] of DIRS) {
            const nx = x + dx;
            const ny = y + dy;

            if (!inB(nx, ny)) continue;

            const ni = idx(nx, ny);
            const k = cost(nx, ny);

            if (k === Infinity || closed[ni]) {
                continue;
            }

            const ng = g[c] + k;

            if (ng < g[ni]) {
                g[ni] = ng;
                par[ni] = c;

                heapPush(
                    open,
                    ng + h(nx, ny),
                    ni
                );
            }
        }
    }

    return null;
}