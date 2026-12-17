import { describe, expect, it } from 'vitest';

import { routeCost, solveRoute } from '@/features/route/held-karp';

/** Small deterministic PRNG so failures are reproducible. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Asymmetric matrix (drive times differ by direction), zero diagonal. */
function randomMatrix(n: number, rand: () => number): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Math.round(60 + rand() * 3600))),
  );
}

function permutations(items: number[]): number[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
  );
}

function bruteForce(matrix: number[][], returnToStart: boolean): number {
  const rest = Array.from({ length: matrix.length - 1 }, (_, i) => i + 1);
  let best = Infinity;
  for (const p of permutations(rest)) {
    const order = returnToStart ? [0, ...p, 0] : [0, ...p];
    best = Math.min(best, routeCost(matrix, order));
  }
  return best;
}

describe('solveRoute (Held-Karp)', () => {
  it('handles one point', () => {
    expect(solveRoute([[0]], { returnToStart: false })).toEqual({ order: [0], cost: 0 });
    expect(solveRoute([[0]], { returnToStart: true })).toEqual({ order: [0], cost: 0 });
  });

  it('handles two points, open and round trip', () => {
    const m = [
      [0, 100],
      [120, 0],
    ];
    expect(solveRoute(m, { returnToStart: false })).toEqual({ order: [0, 1], cost: 100 });
    expect(solveRoute(m, { returnToStart: true })).toEqual({ order: [0, 1, 0], cost: 220 });
  });

  it('always starts at point 0 and visits every point once', () => {
    const m = randomMatrix(8, rng(7));
    const { order } = solveRoute(m, { returnToStart: false });
    expect(order[0]).toBe(0);
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('ends back at the start when asked', () => {
    const { order } = solveRoute(randomMatrix(6, rng(3)), { returnToStart: true });
    expect(order[0]).toBe(0);
    expect(order.at(-1)).toBe(0);
    expect(order).toHaveLength(7);
  });

  it('matches brute force on random asymmetric matrices (n = 3..8)', () => {
    const rand = rng(42);
    for (let n = 3; n <= 8; n += 1) {
      for (let trial = 0; trial < 5; trial += 1) {
        const m = randomMatrix(n, rand);
        for (const returnToStart of [false, true]) {
          const solved = solveRoute(m, { returnToStart });
          expect(solved.cost).toBe(bruteForce(m, returnToStart));
          expect(routeCost(m, solved.order)).toBe(solved.cost);
        }
      }
    }
  });

  it('solves 11 points (start plus 10 stops) quickly', () => {
    const m = randomMatrix(11, rng(11));
    const t0 = performance.now();
    const solved = solveRoute(m, { returnToStart: true });
    expect(performance.now() - t0).toBeLessThan(500);
    expect(solved.order).toHaveLength(12);
  });

  it('refuses more than 11 points or an empty matrix', () => {
    expect(() => solveRoute(randomMatrix(12, rng(1)), { returnToStart: false })).toThrow();
    expect(() => solveRoute([], { returnToStart: false })).toThrow();
  });
});
