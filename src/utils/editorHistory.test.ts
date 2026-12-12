import test from 'node:test';
import assert from 'node:assert/strict';
import type { HistoryState, NodesMap } from '../types/editor';
import { commitHistory, EDITOR_HISTORY_LIMIT, redoHistory, undoHistory } from './editorHistory';

const tree = (name: string): NodesMap => ({ root: { id: 'root', name, type: 'Container', parentId: null, props: {}, children: [] } });
const initial = (): HistoryState => ({ past: [], present: tree('original'), future: [] });

test('undo and redo recover entire immutable snapshots', () => {
  const start = initial();
  const changed = commitHistory(start, tree('edited'));
  const undone = undoHistory(changed);
  assert.equal(undone.present, start.present);
  assert.equal(redoHistory(undone).present, changed.present);
  assert.equal(start.present.root.name, 'original');
});

test('no-op preserves redo and a new branch discards it', () => {
  const undone = undoHistory(commitHistory(initial(), tree('edited')));
  assert.equal(commitHistory(undone, (nodes) => nodes), undone);
  assert.equal(commitHistory(undone, tree('branch')).future.length, 0);
  assert.equal(undoHistory(initial()).past.length, 0);
  const empty = initial();
  assert.equal(redoHistory(empty), empty);
});

test('drag previews commit as one undoable transaction', () => {
  const start = initial();
  const preview = { ...start, present: tree('intermediate') };
  const end = commitHistory(preview, tree('final'), start.present);
  assert.equal(end.past.length, 1);
  assert.equal(undoHistory(end).present, start.present);
});

test('history remains bounded after repeated commits', () => {
  let state = initial();
  for (let index = 0; index < 150; index++) state = commitHistory(state, tree(`${index}`));
  assert.equal(state.past.length, EDITOR_HISTORY_LIMIT);
  assert.equal(state.past[0].root.name, '49');
});
