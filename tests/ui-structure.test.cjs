const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');

const html = fs.readFileSync('index.html', 'utf8');
const expectedPages = ['home', 'workout', 'weight', 'nutrition', 'history', 'settings'];

test('all six navigation controls still target existing screens', () => {
  const navStart = html.indexOf('<nav class="tabs"');
  const navEnd = html.indexOf('</nav>', navStart);
  assert.ok(navStart >= 0 && navEnd > navStart, 'Main navigation is missing');
  const nav = html.slice(navStart, navEnd + '</nav>'.length);
  const targets = [...nav.matchAll(/data-page="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(targets, expectedPages);

  for (const id of expectedPages) {
    assert.ok(html.includes('<section id="' + id + '"'), 'Missing screen section: ' + id);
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

test('weight progress visuals use the Obsidian Gold palette', () => {
  assert.ok(html.includes('stroke="#d5a64c"'));
  assert.ok(html.includes('fill="#f5d58b"'));
  assert.ok(html.includes('background:#302719'));
});

test('the existing local data key remains unchanged', () => {
  assert.ok(html.includes("const KEY='transformTrackerV1'"));
});
