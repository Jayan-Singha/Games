// Test level: a run through Mossbank woods into the edge of Reedwater marsh.
// Built to exercise every movement case: flats, gentle and steep slopes,
// cliffs, gaps, ramps you can launch off, branches and boulders.
import { TILE } from '../../config';
import { LevelBuilder } from '../LevelBuilder';
import type { LevelData } from '../LevelData';

export function buildForestTest(): LevelData {
  const b = new LevelBuilder('forest-test', 'Mossbank Woods', 260, 36, 26);
  const territoryStart = 0;

  // 1. Mossbank camp clearing, where the player starts.
  b.prop('stump', 1).prop('fern', 3).prop('mushroom', 5);
  b.mark((x, y) => ({ kind: 'camp', x, y, clanId: 'mossbank' }), 8);
  b.mark((x, y) => ({ kind: 'checkpoint', x, y }), 4);
  b.playerStartHere(6);
  b.prop('pine', -2, 0, 150).prop('tree', 10, 0, 170).prop('birch', 16, 0, 160);
  b.prop('bush', 11).prop('flower', 13).prop('fern', 15);
  b.flat(18);

  // 2. A gentle rise with low branches to practise jumping through from below.
  b.prop('tree', 2, 0, 220);
  b.gentleUp(2);
  b.branch(1, -4, 4).branch(7, -7, 3).prop('fern', 3).prop('flower', 6);
  b.mark((x, y) => ({ kind: 'prey-spawn', x, y, habitat: 'tree' }), 8, -7);
  b.prop('birch', 4, 0, 170).prop('pine', 9, 0, 140);
  b.flat(10);
  b.gentleDown(2);

  // 3. Rolling hills: build speed downhill, lose it going up.
  b.mark((x, y) => ({ kind: 'prey-spawn', x, y, habitat: 'grass' }), 2);
  b.prop('pine', 1, 0, 120);
  b.flat(4).up(3).prop('rock', 1).prop('birch', 2, 0, 150).flat(3).down(3).flat(2).up(2).flat(1).down(4);
  b.prop('fern', 1).prop('mushroom', 4).prop('tree', 3, 0, 160).prop('pine', 7, 0, 160);
  b.mark((x, y) => ({ kind: 'prey-spawn', x, y, habitat: 'burrow' }), 5);
  b.flat(8);

  // 4. A fallen trunk and boulders to hop over.
  // Props that cover solid blocks are centred on the block, so shift them half a tile left.
  b.block(2, -2, 6, 2).mark((x, y) => ({ kind: 'prop', x: x - TILE / 2, y, prop: 'log' }), 5, -2);
  b.block(12, -1, 2, 1).mark((x, y) => ({ kind: 'prop', x: x - TILE / 2, y, prop: 'boulder' }), 13, -1);
  b.prop('birch', 9, 0, 180).prop('pine', 16, 0, 130);
  b.flat(16);
  b.mark((x, y) => ({ kind: 'checkpoint', x, y }), 0);

  // 5. A great oak: stacked branches lead up to a high ledge.
  b.prop('tree', 3, 0, 300);
  b.branch(1, -3, 3).branch(5, -6, 3).branch(1, -9, 3).branch(5, -12, 4);
  b.mark((x, y) => ({ kind: 'prey-spawn', x, y, habitat: 'tree' }), 6, -12);
  b.prop('pine', 8, 0, 150);
  b.flat(10);

  // 6. A pit (falling in sends you back to the last checkpoint).
  b.flat(2).gap(4).flat(3);
  b.mark((x, y) => ({ kind: 'checkpoint', x, y }), 1);

  // 7. Cliff up onto a ridge, then a long steep run down into a launch ramp.
  b.prop('birch', 1, 0, 150);
  b.flat(4).step(-3).prop('tree', 3, 0, 180).flat(6).prop('rock', 2).step(-2).flat(8).prop('fern', 2).prop('flower', 5);
  b.down(7).flat(2).gentleUp(1).up(2);
  b.gap(6);
  b.step(4).flat(3);
  b.mark((x, y) => ({ kind: 'checkpoint', x, y }), 0);

  // 8. Stream hollow: lower, damp ground where water prey will live.
  b.prop('pine', 2, 0, 140);
  b.flat(4).down(2).prop('birch', 2, 0, 170).prop('tree', 8, 0, 200).flat(10);
  b.mark((x, y) => ({ kind: 'prey-spawn', x, y, habitat: 'water' }), -5);
  b.prop('fern', -8).prop('mushroom', -3);
  b.up(2).flat(4);

  const borderCol = b.cursor.col + 2;
  b.mark((x, y) => ({ kind: 'border', x, y, between: ['mossbank', 'reedwater'] }), 2);

  // 9. Into Reedwater's marsh: low mounds and reeds.
  b.flat(6).gentleUp(1).flat(3).gentleDown(1).flat(5);
  b.prop('bush', -3).prop('reeds', -5).prop('reeds', -1);
  b.gentleUp(1).gentleDown(1).flat(4);
  b.mark((x, y) => ({ kind: 'prey-spawn', x, y, habitat: 'water' }), -2);
  b.prop('reeds', 3).prop('reeds', 9).prop('reeds', 14).prop('birch', 6, 0, 150).prop('tree', 12, 0, 180).prop('pine', 18, 0, 150);
  b.flat(20);

  const level = b.build();
  level.markers.push(
    { kind: 'territory', x: territoryStart, x2: borderCol * TILE, clanId: 'mossbank' },
    { kind: 'territory', x: borderCol * TILE, x2: level.width * TILE, clanId: 'reedwater' },
  );
  return level;
}
