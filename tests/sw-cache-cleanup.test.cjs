const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

test('service-worker activation preserves non-app caches used by offline models', async () => {
  const listeners = new Map();
  const deleted = [];
  const cacheNames = [
    'transform-static-v12',
    'transform-static-v13',
    'transform-static-v14',
    'transformers-cache',
    'transformers-wasm-cache',
    'unrelated-feature-cache'
  ];

  const self = {
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    clients: { claim: async () => {} },
    skipWaiting: async () => {}
  };
  const caches = {
    keys: async () => cacheNames,
    delete: async (name) => {
      deleted.push(name);
      return true;
    },
    open: async () => ({ addAll: async () => {} }),
    match: async () => null
  };

  vm.runInNewContext(fs.readFileSync('sw.js', 'utf8'), {
    self,
    caches,
    URL,
    fetch: async () => new Response('ok'),
    Response
  });

  let activation;
  listeners.get('activate')({ waitUntil(promise) { activation = promise; } });
  await activation;

  assert.deepEqual(deleted, ['transform-static-v12', 'transform-static-v13']);
  assert.ok(!deleted.includes('transformers-cache'));
  assert.ok(!deleted.includes('transformers-wasm-cache'));
});
