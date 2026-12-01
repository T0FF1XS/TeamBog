const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'common.js'), 'utf8');
const context = {
  window: { addEventListener() {} },
  document: { addEventListener() {} },
  MENU: [{ id: 1, n: 'Active dish', p: 10, c: 'Meals', e: 'utensils', on: 1 }],
};

vm.runInNewContext(`${source}\nglobalThis.testMenuLine = menuLine;`, context);
const originalMenuLength = context.MENU.length;
const historicalItem = context.testMenuLine('Archived dish', '12.50');

assert.equal(historicalItem.n, 'Archived dish');
assert.equal(historicalItem.p, 12.5);
assert.equal(context.MENU.length, originalMenuLength, 'Historical order items must not appear in the active menu.');

console.log('Menu history tests passed.');
