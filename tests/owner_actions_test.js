const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const vm = require('vm');

async function main() {
  const ownerPath = path.join(__dirname, '..', 'js', 'owner.js');
  const source = fs.readFileSync(ownerPath, 'utf8');
  const withoutBoot = source.replace(
    /\nboot\(\);\s*$/,
    '\nglobalThis.ownerActions = A; globalThis.ownerViews = V;'
  );
  assert.notEqual(withoutBoot, source, 'Expected owner.js to end with its boot call.');

  const requests = [];
  const messages = [];
  const menuItem = {
    id: 5,
    n: 'Blocked dish',
    categoryId: 2,
    portionsLeft: null,
    configuredAvailable: true,
    on: 0,
  };
  let quantity = '1.25';
  const document = {
    addEventListener() {},
    querySelector(selector) {
      if (selector === '#recipe-menu-item') return { value: '7' };
      if (selector === '[data-recipe-quantity="3"]') return { value: quantity };
      return null;
    },
    querySelectorAll(selector) {
      return selector === '[data-recipe-ingredient]:checked' ? [{ value: '3' }] : [];
    },
  };
  const context = {
    document,
    S: {
      catering: [{
        id: 21,
        customerName: 'Sample customer',
        contactPhone: '5551234567',
        eventAt: '2026-07-01 12:00:00',
        eventAddress: 'Sample address',
        guestCount: 18,
        details: 'Lunch service',
        status: 'pending',
      }],
      discountOrders: [],
      discountHistory: [{
        orderId: 31,
        orderStatus: 'paid',
        total: '100.00',
        amount: '10.00',
        reason: 'Service recovery',
        authorizedBy: 'Owner',
        createdAt: '2026-06-01 13:00:00',
      }],
    },
    T: { staff: [], stock: [], calls: [] },
    $(selector) {
      return document.querySelector(selector);
    },
    $$(selector) {
      return document.querySelectorAll(selector);
    },
    M(id) {
      return Number(id) === menuItem.id ? menuItem : null;
    },
    A_COMMON: {},
    Backend: {
      async request(...args) {
        requests.push(args);
        return {};
      },
    },
    async loadBackendState() {},
    render() {},
    L(items, renderItem) {
      return items.map(renderItem).join('');
    },
    P(value) {
      return String(value);
    },
    chip(label) {
      return String(label);
    },
    esc(value) {
      return String(value);
    },
    tbl(headers, rows) {
      return JSON.stringify({ headers, rows });
    },
    empty() {
      return 'empty';
    },
    toast(message) {
      messages.push(message);
    },
  };

  vm.runInNewContext(withoutBoot, context);
  assert.equal(typeof context.ownerActions.saveRecipe, 'function');

  const cateringView = context.ownerViews['owner.cater']();
  assert.match(cateringView, /Create booking/);
  assert.match(cateringView, /21:confirmed/);
  assert.match(cateringView, /Booking history/);

  const discountView = context.ownerViews['owner.disc']();
  assert.match(discountView, /Discount history/);
  assert.match(discountView, /Service recovery/);

  await context.ownerActions.saveRecipe();
  assert.equal(requests.length, 1);
  assert.equal(requests[0][0], 'inventory.php');
  assert.equal(requests[0][1].method, 'POST');
  assert.equal(requests[0][1].body.action, 'saveRecipe');
  assert.equal(requests[0][1].body.menuItemId, 7);
  assert.equal(requests[0][1].body.ingredients[0].ingredientId, 3);
  assert.equal(requests[0][1].body.ingredients[0].quantityPerPortion, '1.25');

  await context.ownerActions.price(5, '12.50');
  assert.equal(requests[1][1].body.available, true, 'Price edits must preserve owner-configured availability.');

  await context.ownerActions.tog(5);
  assert.equal(requests[2][1].body.available, false, 'The availability switch must toggle the owner-configured state.');

  quantity = '0';
  await context.ownerActions.saveRecipe();
  assert.equal(requests.length, 3, 'Invalid recipe quantities must not be submitted.');
  assert.match(messages[messages.length - 1], /positive quantity/);

  console.log('Owner action tests passed.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
