/**
 * Exact shortest visiting order with Held-Karp dynamic programming.
 *
 * Point 0 is the fixed start. The end is open (finish at whichever stop is best) or, with
 * `returnToStart`, back at point 0. Costs come from an n×n matrix (drive seconds), which may be
 * asymmetric. O(2^n · n²): for the 11-point cap (start plus 10 stops) that is about 250k steps.
 */
export const MAX_POINTS = 11;

export type CostMatrix = readonly (readonly number[])[];

export interface SolveOptions {
  returnToStart: boolean;
}

export interface Solution {
  /** Point indexes in visiting order. Starts with 0; ends with 0 again when returning. */
  order: number[];
  /** Total cost of `order`. */
  cost: number;
}

/** matrix[i][j], or Infinity when the cell is missing. */
export function cell(matrix: CostMatrix, i: number, j: number): number {
  return matrix[i]?.[j] ?? Infinity;
}

/** Sum of the matrix entries along consecutive points of `order`. */
export function routeCost(matrix: CostMatrix, order: readonly number[]): number {
  let total = 0;
  for (let i = 1; i < order.length; i += 1) {
    total += cell(matrix, order[i - 1] ?? 0, order[i] ?? 0);
  }
  return total;
}

/**
 * Flat tables indexed by `mask * stops + j`: the cheapest path from 0 through the stops in
 * `mask`, ending at stop j, and the stop before j on that path. Stops are points 1..n-1; bit
 * (j-1) of a mask stands for stop j.
 */
interface Tables {
  cost: Float64Array;
  parent: Int8Array;
  stops: number;
}

function relax(t: Tables, matrix: CostMatrix, mask: number, j: number): void {
  const here = t.cost[mask * t.stops + j] ?? Infinity;
  if (here === Infinity) return;
  for (let k = 0; k < t.stops; k += 1) {
    if (mask & (1 << k)) continue;
    const slot = (mask | (1 << k)) * t.stops + k;
    const candidate = here + cell(matrix, j + 1, k + 1);
    if (candidate < (t.cost[slot] ?? Infinity)) {
      t.cost[slot] = candidate;
      t.parent[slot] = j;
    }
  }
}

function fillTables(matrix: CostMatrix, stops: number): Tables {
  const full = 1 << stops;
  const t: Tables = {
    cost: new Float64Array(full * stops).fill(Infinity),
    parent: new Int8Array(full * stops).fill(-1),
    stops,
  };
  for (let j = 0; j < stops; j += 1) t.cost[(1 << j) * stops + j] = cell(matrix, 0, j + 1);
  for (let mask = 1; mask < full; mask += 1) {
    for (let j = 0; j < stops; j += 1) {
      if (mask & (1 << j)) relax(t, matrix, mask, j);
    }
  }
  return t;
}

function walkBack(t: Tables, last: number): number[] {
  const order: number[] = [];
  let mask = (1 << t.stops) - 1;
  let at = last;
  while (at !== -1) {
    order.push(at + 1);
    const prev = t.parent[mask * t.stops + at] ?? -1;
    mask &= ~(1 << at);
    at = prev;
  }
  return [0, ...order.reverse()];
}

export function solveRoute(matrix: CostMatrix, options: SolveOptions): Solution {
  const n = matrix.length;
  if (n === 0) throw new Error('solveRoute needs at least one point');
  if (n > MAX_POINTS) throw new Error(`solveRoute handles at most ${MAX_POINTS} points`);
  if (n === 1) return { order: [0], cost: 0 };

  const stops = n - 1;
  const t = fillTables(matrix, stops);
  const fullMask = (1 << stops) - 1;

  let best = Infinity;
  let last = 0;
  for (let j = 0; j < stops; j += 1) {
    const back = options.returnToStart ? cell(matrix, j + 1, 0) : 0;
    const total = (t.cost[fullMask * stops + j] ?? Infinity) + back;
    if (total < best) {
      best = total;
      last = j;
    }
  }

  const order = walkBack(t, last);
  if (options.returnToStart) order.push(0);
  return { order, cost: best };
}
