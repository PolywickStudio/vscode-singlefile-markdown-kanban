'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { addCard, createStarterColumns, deleteCard, moveCard, parseBoard, updateCard } = require('../src/boardModel');

const SAMPLE = `# Project

## Working Agreement

This is not a lane.

## Ready

### A-1 — First

- Status: Ready
- Detail: Keep me

### A-2 — Second

Second body.

## In Progress

No cards currently in progress.

## Done

### A-0 — Finished

Complete.

## Card Template

\`\`\`markdown
### EXAMPLE — Not a card
\`\`\`
`;

test('parses status lanes and ignores prose and fenced headings', () => {
  const board = parseBoard(SAMPLE);
  assert.deepEqual(board.columns.map(column => column.title), ['Ready', 'In Progress', 'Done']);
  assert.deepEqual(board.columns[0].cards.map(card => card.title), ['A-1 — First', 'A-2 — Second']);
  assert.equal(board.columns[1].cards.length, 0);
});

test('moves a complete card section into an empty lane', () => {
  const board = parseBoard(SAMPLE);
  const result = moveCard(SAMPLE, board.columns[0].cards[0].id, board.columns[1].id, 0);
  const moved = parseBoard(result);
  assert.deepEqual(moved.columns[0].cards.map(card => card.title), ['A-2 — Second']);
  assert.deepEqual(moved.columns[1].cards.map(card => card.title), ['A-1 — First']);
  assert.match(moved.columns[1].cards[0].body, /Detail: Keep me/);
  assert.doesNotMatch(result, /No cards currently in progress/);
});

test('drops the first card below the last using the webview insertion index', () => {
  const board = parseBoard(SAMPLE);
  const result = moveCard(SAMPLE, board.columns[0].cards[0].id, board.columns[0].id, 1);
  assert.deepEqual(parseBoard(result).columns[0].cards.map(card => card.title), ['A-2 — Second', 'A-1 — First']);
});

test('initializes an existing note once and preserves its line endings', () => {
  const note = '# Notes\r\n\r\nKeep this.';
  const board = createStarterColumns(note);
  assert.equal(board, note + '\r\n\r\n## Ready\r\n\r\n## In Progress\r\n\r\n## Done\r\n');
  assert.equal(createStarterColumns(board), board);
});

test('adds, edits, and deletes a card', () => {
  let board = parseBoard(SAMPLE);
  let result = addCard(SAMPLE, board.columns[1].id, 'A-3 — New', '- Status: Ready');
  board = parseBoard(result);
  const added = board.columns[1].cards[0];
  assert.equal(added.title, 'A-3 — New');

  result = updateCard(result, added.id, 'A-3 — Renamed', 'Updated body');
  board = parseBoard(result);
  assert.equal(board.columns[1].cards[0].title, 'A-3 — Renamed');
  assert.equal(board.columns[1].cards[0].body, 'Updated body');

  result = deleteCard(result, board.columns[1].cards[0].id);
  assert.equal(parseBoard(result).columns[1].cards.length, 0);
});
