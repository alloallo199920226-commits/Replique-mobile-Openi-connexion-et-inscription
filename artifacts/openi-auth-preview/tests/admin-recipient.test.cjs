const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const admin = fs.readFileSync(path.join(__dirname, '../public/imported-admin/admin.js'), 'utf8');
const start = admin.indexOf('  function localRecipientNumber(');
const end = admin.indexOf('  const scopePath=', start);

function formatter() {
  const context = vm.createContext({});
  vm.runInContext(`
    const esc=value=>String(value);
    const txCard=t=>'<b>Numéro de réception</b><span>'+t.payerNumber+'</span>';
    const copyable=(value,label,before)=>'<button data-before="'+before+'" data-copy-value="'+value+'">Copier</button><span>'+value+'</span>';
    ${admin.slice(start, end)}
    globalThis.render=pendingWithdrawalCard;
    globalThis.local=localRecipientNumber;
  `, context);
  return context;
}

test('pending recipient renders without any separately loaded global helper', () => {
  const ctx = formatter();
  assert.equal(ctx.OpeniRecipientNumber, undefined);
  const row = {type: 'withdrawal', status: 'pending', payerNumber: '+2290197000000'};
  const html = ctx.render(row);
  assert.match(html, /data-before="true" data-copy-value="0197000000"/);
  assert(html.indexOf('<button') < html.indexOf('<span>0197000000'));
  assert.equal(row.payerNumber, '+2290197000000');
});

test('national zeros, completed withdrawals and deposits stay intact', () => {
  const ctx = formatter();
  assert.equal(ctx.local('+225 07 00 00 00 00'), '0700000000');
  assert.equal(ctx.local('0022890000000'), '90000000');
  assert.equal(ctx.local('0197000000'), '0197000000');
  for (const row of [
    {type: 'withdrawal', status: 'completed', payerNumber: '+2290197000000'},
    {type: 'deposit', status: 'pending', payerNumber: '+2290197000000'},
  ]) assert.match(ctx.render(row), /\+2290197000000/);
});

test('active paginated history uses the pending withdrawal formatter', () => {
  assert.match(admin, /createAdminTransactionHistory\(\{root:out,api,scope:"general",\s*renderCard:pendingWithdrawalCard,/);
});
