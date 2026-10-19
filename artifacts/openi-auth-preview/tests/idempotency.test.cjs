const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function fixture() {
  const storage = {};
  Object.defineProperties(storage, {
    getItem: { value: (k) => storage[k] ?? null },
    setItem: { value: (k, v) => { storage[k] = v; } },
    removeItem: { value: (k) => { delete storage[k]; } },
  });
  const module = { exports: {} };
  let ids = 0;
  const source = ts.transpileModule(readFileSync(resolve(__dirname, '../src/lib/idem.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const context = { module, exports: module.exports, sessionStorage: storage, Date, Error,
    require: (name) => name === './api'
      ? { uuid: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}` }
      : { useQueryClient: () => { throw new Error('not used in storage tests'); } } };
  vm.runInNewContext(source, context);
  return { api: module.exports, storage, context };
}

test('uncertain purchases A and B retain independent UUIDs across repeated reads', () => {
  const { api } = fixture();
  const a = api.idemId('owner', 'purchase', 'product-a|15000');
  const b = api.idemId('owner', 'purchase', 'product-b|30000');
  assert.notEqual(a, b);
  assert.equal(api.idemId('owner', 'purchase', 'product-a|15000'), a);
  api.clearIdem('owner', 'purchase', 'product-b|30000');
  assert.equal(api.idemId('owner', 'purchase', 'product-a|15000'), a);
  assert.notEqual(api.idemId('owner', 'purchase', 'product-b|30000'), b);
});

test('account, operation and complete payload all scope the key', () => {
  const { api } = fixture();
  const variants = [
    ['a', 'purchase', 'p|1'], ['b', 'purchase', 'p|1'],
    ['a', 'withdrawal', 'p|1'], ['a', 'purchase', 'p|2'],
  ].map((args) => api.idemId(...args));
  assert.equal(new Set(variants).size, 4);
});

test('unavailable browser storage fails closed instead of generating a new request', () => {
  const { api, context } = fixture();
  context.sessionStorage = { setItem() { throw new Error('blocked'); } };
  assert.throws(() => api.idemId('a', 'purchase', 'p|1'), api.StoreError);
  assert.throws(() => api.writeDraft('a', { amount: 500, created_at: Date.now() }), api.StoreError);
  assert.match(api.loadDraft('a').error, /stockage/);
});

test('corrupt retained financial key fails closed instead of replacing the uncertain request', () => {
  const { api, storage } = fixture();
  api.idemId('a', 'purchase', 'p|1');
  const key = Object.keys(storage)[0];
  storage[key] = '{corrupt';
  assert.throws(() => api.idemId('a', 'purchase', 'p|1'), api.StoreError);
  assert.equal(storage[key], '{corrupt');
});

test('draft expiry rejects a new payment but retains an unresolved deposit retry', () => {
  const { api } = fixture();
  api.writeDraft('a', { amount: 500, created_at: Date.now() - api.DRAFT_TTL - 1000 });
  assert.equal(api.loadDraft('a').draft, null);
  api.idemId('a', 'deposit', '500|channel|phone|receipt');
  api.writeDraft('a', { amount: 500, created_at: Date.now() - api.DRAFT_TTL - 1000 });
  assert.equal(api.loadDraft('a').draft.amount, 500);
  assert.equal(api.loadDraft('b').draft, null);
});
