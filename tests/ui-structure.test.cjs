const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');

const html = fs.readFileSync('index.html', 'utf8');
const expectedPages = ['home', 'workout', 'weight', 'nutrition', 'history', 'settings'];

test('all six navigation controls still target existing screens', () => {
  const nav = html.match(/<nav class="tabs"[\\s\\S]*?<\\/nav>/i)?.[0] || '';
  const targets = [...nav.matchAll(/data-page="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(targets, expectedPages);

  for (const id of expectedPages) {
    assert.match(html, new RegExp('<section\\\\b[^>]*id=["\\\\']' + id + '["\\\\']'));
  }
});

test('archive and trash icon controls remain accessible and touch-sized', () => {
  assert.ok(html.includes('aria-label="Archive entry"'));
  assert.ok(html.includes('aria-label="Remove entry (choose Archive or Trash)"'));
  assert.ok(html.includes('aria-label="Move to Archive"'));
  assert.ok(html.includes('aria-label="Move to Trash"'));
  assert.ok(html.includes('.icon-action{flex:0 0 48px'));
  assert.ok(html.includes('min-height:48px'));
});

test('the existing local data key remains unchanged', () => {
  assert.ok(html.includes("const KEY='transformTrackerV1'"));
});
