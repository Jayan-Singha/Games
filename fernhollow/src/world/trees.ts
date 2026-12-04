// Shared tree geometry: how big a tree prop is drawn, and where its trunk is,
// so the renderer and the climbing physics always agree.
import type { PropKind } from './LevelData';

export type TreeKind = Extract<PropKind, 'tree' | 'pine' | 'birch'>;

export const DEFAULT_TREE_SIZE: Record<TreeKind, number> = { tree: 200, pine: 170, birch: 190 };

export function isTree(kind: PropKind): kind is TreeKind {
  return kind === 'tree' || kind === 'pine' || kind === 'birch';
}

/** Climbable trunk relative to the tree's base, or null for trees you can't climb (pines). */
export function trunkOf(kind: TreeKind, size: number): { halfW: number; height: number } | null {
  if (kind === 'tree') return { halfW: Math.max(3, size * 0.11) * 0.55, height: size * 0.5 };
  if (kind === 'birch') return { halfW: Math.max(2, size * 0.045) * 0.5 + 1, height: size * 0.62 };
  return null;
}
