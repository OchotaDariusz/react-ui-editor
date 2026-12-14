import assert from 'node:assert/strict';
import test from 'node:test';
import type { NodesMap } from '../types/editor';
import { canPlaceLayer, dropAxis, dropPositionAt, edgeScroll, gapDistance } from './canvasDrop';
import { moveNodeRelativeToTarget } from './editorLogic';

const nodes: NodesMap = {
  root: { id: 'root', name: 'Root', type: 'Container', parentId: null, children: ['a', 'b', 'c'], props: {} },
  a: { id: 'a', name: 'A', type: 'Text', parentId: 'root', children: [], props: {} },
  b: { id: 'b', name: 'B', type: 'Grid', parentId: 'root', children: ['d'], props: {} },
  c: { id: 'c', name: 'C', type: 'Button', parentId: 'root', children: [], props: {} },
  d: { id: 'd', name: 'D', type: 'Text', parentId: 'b', children: [], props: {} },
};

test('placement feedback matches the tree operation, including cycles and adjacent no-ops', () => {
  for (const source of Object.keys(nodes)) {
    for (const target of Object.keys(nodes)) {
      for (const position of ['inside', 'before', 'after'] as const) {
        const changed = moveNodeRelativeToTarget(nodes, source, target, position) !== nodes;
        assert.equal(canPlaceLayer(nodes, source, target, position), changed, [source, position, target].join(' '));
      }
    }
  }
});

test('hidden and locked ancestors prevent dragging, moving into and inserting new items', () => {
  for (const key of ['locked', 'hidden']) {
    const blocked = { ...nodes, b: { ...nodes.b, [key]: true } };
    assert.equal(canPlaceLayer(blocked, 'd', 'root', 'inside'), false);
    assert.equal(canPlaceLayer(blocked, 'a', 'b', 'inside'), false);
    assert.equal(canPlaceLayer(blocked, undefined, 'd', 'before'), false);
  }
  assert.equal(canPlaceLayer(nodes, undefined, 'root', 'inside'), true);
  assert.equal(canPlaceLayer(nodes, undefined, 'root', 'after'), false);
  assert.equal(canPlaceLayer(nodes, undefined, 'a', 'inside'), false);
  assert.equal(canPlaceLayer(nodes, 'missing', 'root', 'inside'), false);
});

const grid = { display: 'grid', gridTemplateColumns: '320px', direction: 'ltr', flexDirection: 'row' };
const rect = { left: 20, top: 10, width: 200, height: 100 };

test('resolved tracks and flex directions determine physical insertion edges', () => {
  const pointer = { x: 30, y: 100 };
  const position = (layout: typeof grid) => dropPositionAt(pointer, rect, dropAxis(layout), false);
  assert.equal(position(grid), 'after');
  assert.equal(position({ ...grid, gridTemplateColumns: '120px 120px' }), 'before');
  const row = { ...grid, display: 'inline-flex' };
  assert.equal(position(row), 'before');
  assert.equal(position({ ...row, direction: 'rtl' }), 'after');
  assert.equal(position({ ...row, flexDirection: 'row-reverse' }), 'after');
  assert.equal(position({ ...row, flexDirection: 'row-reverse', direction: 'rtl' }), 'before');
  assert.equal(position({ ...row, flexDirection: 'column-reverse' }), 'before');
});

test('container centers nest and edges reorder at both small and large sizes', () => {
  const axis = dropAxis(grid);
  const position = (y: number, height: number) => dropPositionAt({ x: 50, y }, { ...rect, height }, axis, true);
  assert.equal(position(11, 20), 'before');
  assert.equal(position(20, 20), 'inside');
  assert.equal(position(29, 20), 'after');
  assert.equal(position(50, 1000), 'inside');
  assert.equal(position(1009, 1000), 'after');
});

test('gaps snap to the nearest aligned edge and ignore hidden or off-axis children', () => {
  const horizontal = { x: 228, y: 20 };
  const vertical = { x: 120, y: 116 };
  assert.equal(gapDistance(horizontal, rect, true), 8);
  assert.equal(gapDistance(horizontal, { ...rect, left: 240 }, true), 12);
  assert.equal(gapDistance(horizontal, rect, false), Infinity);
  assert.equal(gapDistance(vertical, rect, false), 6);
  assert.equal(gapDistance(vertical, rect, true), Infinity);
  assert.equal(gapDistance(vertical, { ...rect, height: 0 }, false), Infinity);
});

test('auto-scroll accelerates at either edge and stops outside the pane', () => {
  const velocity = (point: number) => edgeScroll(point, 100, 400);
  assert.equal(velocity(99), 0);
  assert.ok(velocity(100) < velocity(120));
  assert.ok(velocity(120) < 0);
  assert.equal(velocity(300), 0);
  assert.equal(velocity(480), -velocity(120));
  assert.equal(velocity(501), 0);
});
