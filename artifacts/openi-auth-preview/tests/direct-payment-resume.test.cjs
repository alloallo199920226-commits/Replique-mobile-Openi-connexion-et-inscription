const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/directPaymentResume.ts'), 'utf8');
const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
const exportsObject = {};
vm.runInNewContext(js, {exports: exportsObject});
const {findSubmittedPayment} = exportsObject;
const pending = {id: 'old-request', amount: 3000, operator: 'mtn_bj', payer_phone: '+2290197000000', status: 'unknown'};
const fresh = {amount: 3000, created_at: Date.now()};
const submitted = {...fresh, direct_operator: pending.operator, payer_phone: pending.payer_phone};

test('a newly chosen amount does not resume an old pending request', () => {
  assert.equal(findSubmittedPayment(fresh, [pending]), undefined);
  assert.equal(findSubmittedPayment(null, [pending]), undefined);
  assert.equal(findSubmittedPayment({...fresh, payer_phone: pending.payer_phone}, [pending]), undefined);
});

test('reload resumes only the exact previously submitted payment', () => {
  assert.equal(findSubmittedPayment(submitted, [pending]), pending);
  for (const status of ['pending', 'processing', 'settling', 'unknown', 'otp_required', 'review']) {
    const request = {...pending, status};
    assert.equal(findSubmittedPayment(submitted, [request]), request);
  }
});

test('same amount is not enough if the operator or number differs', () => {
  for (const changes of [
    {operator: 'moov_bj'}, {payer_phone: '+2290197000001'}, {amount: 6000},
    {status: 'successful'}, {status: 'failed'},
  ]) assert.equal(findSubmittedPayment(submitted, [{...pending, ...changes}]), undefined);
});
