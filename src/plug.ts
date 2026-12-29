/**
 * brep-bench #320: a 4 by 4 by 1 block with a 2 by 2 square bore, and a diamond plug across it.
 * `d` is the plug's diagonal. From 2 up to 4 it leaves one right triangle open in each corner.
 */
export const CASE = 3, SEALED = 4;
const leg = (d: number) => Math.max(0, 2 - d / 2);
export const gaps = (d: number) => (leg(d) > 1e-9 ? 4 : 0);
export const volume = (d: number) => 16 - 4 * (leg(d) ** 2 / 2);
