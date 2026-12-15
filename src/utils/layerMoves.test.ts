import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_NODES as nodes } from '../constants/editorDefaults';
import { layerDestinations, siblingMove } from './layerMoves';

test('sibling commands stop at boundaries and skip illegal moves', () => {
  assert.deepEqual(siblingMove(nodes, 'heading-1', -1), { targetId: 'badge-1', position: 'before' });
  assert.deepEqual(siblingMove(nodes, 'heading-1', 1), { targetId: 'text-1', position: 'after' });
  assert.equal(siblingMove(nodes, 'badge-1', -1), undefined);
  assert.equal(siblingMove(nodes, 'btn-1', 1), undefined);
  assert.equal(siblingMove(nodes, 'root', 1), undefined);
  assert.equal(siblingMove({ ...nodes, 'hero-1': { ...nodes['hero-1'], locked: true } }, 'heading-1', -1), undefined);
});

test('move sheet hides descendants and only offers meaningful placements', () => {
  assert.deepEqual(layerDestinations(nodes, 'hero-1'), []);
  const targets = layerDestinations(nodes, 'heading-1');
  assert.deepEqual(targets.find(t => t.id === 'root')?.positions, ['inside']);
  assert.deepEqual(targets.find(t => t.id === 'text-1')?.positions, ['after']);
  assert.equal(targets.find(t => t.id === 'heading-1'), undefined);
});
