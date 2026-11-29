'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createPaymentService } = require('../payments.cjs');

const instructions = {
  jazzcash_number: '03123456789', bank_name: 'Example Bank',
  bank_account_title: 'Example Recipient', bank_account_number: '123456789',
  bank_iban: 'PK00EXAMPLE123456789', bank_branch: 'Example Branch',
};
function read(env) {
  return createPaymentService({ store: {}, lms: {}, env }).instructions();
}

test('imports the complete existing payment instructions without changing values', () => {
  assert.deepEqual(read({ SHAMA_PAYMENT_INSTRUCTIONS_JSON: JSON.stringify(instructions) }), instructions);
});

test('explicit payment settings override imported values', () => {
  const result = read({ SHAMA_PAYMENT_INSTRUCTIONS_JSON: JSON.stringify(instructions), SHAMA_BANK_NAME: 'Updated Bank' });
  assert.equal(result.bank_name, 'Updated Bank');
  assert.equal(result.bank_iban, instructions.bank_iban);
});

test('rejects malformed and incomplete imported payment instructions', () => {
  for (const value of ['{', '[]', 'null', JSON.stringify({ ...instructions, bank_iban: '' })]) {
    assert.throws(() => read({ SHAMA_PAYMENT_INSTRUCTIONS_JSON: value }), error => error.status === 503);
  }
});

test('continues to accept separately configured payment settings', () => {
  assert.deepEqual(read({ SHAMA_JAZZCASH_NUMBER: instructions.jazzcash_number, SHAMA_BANK_NAME: instructions.bank_name,
    SHAMA_BANK_ACCOUNT_TITLE: instructions.bank_account_title, SHAMA_BANK_ACCOUNT_NUMBER: instructions.bank_account_number,
    SHAMA_BANK_IBAN: instructions.bank_iban, SHAMA_BANK_BRANCH: instructions.bank_branch }), instructions);
});
