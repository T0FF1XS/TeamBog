const ROLE = 'owner';
const R = {
  owner: {
    n: 'Owner',
    d: 'Menu, stock and reports',
    e: 'store',
    nav: [
      ['reports', 'Reports', 'chart-line'],
      ['menu', 'Menu', 'book-open'],
      ['stock', 'Inventory', 'package'],
      ['staff', 'Staff', 'users'],
      ['deliv', 'Delivery', 'bike'],
      ['cater', 'Catering', 'party-popper'],
      ['fb', 'Feedback', 'star'],
      ['log', 'Activity log', 'history'],
      ['disc', 'Discounts', 'badge-percent'],
      ['qr', 'Table QR', 'qr-code'],
      ['set', 'Settings', 'settings'],
    ],
  },
};
const alerts = () => [
  ...T.stock.filter((s) => s[2] <= s[3]).map((s) => `Low stock: ${s[0]}`),
  ...S.calls.map((call) => `Table ${call.tb}: ${call.w}`),
  ...(S.featureErrors?.serviceRequests ? ['Customer service alerts could not be loaded.'] : []),
];
const featureNotice = (key) => S.featureErrors?.[key]
  ? `<div class="card rise" role="alert"><b>Feature data unavailable</b><p class="mut">${esc(S.featureErrors[key])}</p><button class="btn g" data-a="retryOwnerData">Retry feature data</button></div>`
  : '';
const dashboard = () => {
  const data = S.dashboard || {};
  const totals = data.paymentTotals || {};
  const closeout = data.closeout;
  const lowStock = data.lowStock || [];
  const history = data.dailyHistory || [];
  const shifts = S.shiftData?.shifts || [];
  return `<div class="grid stag">${stat("Today's sales", P(data.sales || 0))}${stat('Orders today', data.orderCount || 0)}${stat('Paid orders', data.paidOrders || 0)}${stat('Open orders', data.openOrders || 0)}${stat('Average prep time', data.averagePrepMinutes === null || data.averagePrepMinutes === undefined ? '—' : `${data.averagePrepMinutes} min`)}</div>
    <div class="grid stag" style="margin-top:14px">${['cash', 'gcash', 'card'].map((method) => stat(`${method.toUpperCase()} payments · ${data.paymentCounts?.[method] || 0}`, P(totals[method] || 0))).join('')}</div>
    <div class="two" style="margin-top:14px">
      <section class="card col"><div class="row sp"><h3>Low-stock warnings</h3><button class="btn g" data-a="go" data-v="stock">Manage inventory</button></div>${lowStock.length ? L(lowStock, (item) => `<div class="row sp"><span>${esc(item.name)} · ${esc(item.stock)} ${esc(item.unit)} remaining (minimum ${esc(item.threshold)})</span>${chip('Low', 'bad')}</div>`) : '<p class="mut">No active ingredients are below their warning levels.</p>'}</section>
      <section class="card col"><h3>Cash reconciliation</h3>${closeout ? `<p>Closed ${esc(closeout.closedAt)}. Expected ${P(closeout.expectedCash)}, counted ${P(closeout.countedCash)}, variance ${P(closeout.variance)}.</p>` : `<p class="mut">Expected cash = opening float + today's cash payments (${P(totals.cash || 0)}).</p><label for="opening-float">Opening cash float</label><input id="opening-float" type="number" min="0" step="0.01" value="0"><label for="counted-cash">Counted cash at close</label><input id="counted-cash" type="number" min="0" step="0.01"><button class="btn" data-a="closeDay">Reconcile and close today</button>`}</section>
    </div>
    <section class="card col rise" style="margin-top:14px"><h3>Sales and prep history · ${esc(data.historyFrom || '')} to ${esc(data.historyTo || '')}</h3>${history.length ? tbl(['Date', 'Orders', 'Paid orders', 'Sales', 'Cash / GCash / card', 'Average prep'], history.map((day) => [esc(day.date), day.orderCount, day.paidOrders, P(day.sales), `${day.cashCount} / ${day.gcashCount} / ${day.cardCount}`, day.averagePrepMinutes === null ? '—' : `${day.averagePrepMinutes} min`])) : '<p class="mut">Daily sales and prep history will build as transactions are recorded.</p>'}</section>
    <section class="card col rise" style="margin-top:14px"><h3>Cashier shift history</h3>${shifts.length ? tbl(['Cashier', 'Opened', 'Closed', 'Expected', 'Counted', 'Variance'], shifts.map((shift) => [esc(shift.staffName), esc(shift.openedAt), esc(shift.closedAt || 'Open'), shift.expectedCash === null ? '—' : P(shift.expectedCash), shift.countedCash === null ? '—' : P(shift.countedCash), shift.variance === null ? '—' : P(shift.variance)])) : '<p class="mut">No cashier shifts recorded yet.</p>'}</section>`;
};
const renderDeliveries = () => {
  const orders = S.deliveries || [];
  return orders.length ? tbl(['Order', 'Type', 'Address', 'Fee', 'Order status', 'Fulfillment', 'Action'], orders.map((order) => {
    const orderReady = ['ready', 'served', 'paid'].includes(order.orderStatus);
    const orderServed = ['served', 'paid'].includes(order.orderStatus);
    const next = order.status === 'pending'
      ? 'preparing'
      : order.status === 'preparing' && orderReady
        ? (order.type === 'delivery' ? 'out_for_delivery' : orderServed ? 'completed' : '')
        : order.status === 'out_for_delivery' && orderServed ? 'completed' : '';
    return [
      `#${order.orderId}`,
      esc(order.type),
      esc(order.address || 'Pickup'),
      P(order.fee),
      esc(order.orderStatus),
      chip(esc(order.status.replaceAll('_', ' ')), order.status === 'completed' ? 'ok' : 'warn'),
      next ? `<button class="btn g" data-a="deliveryStatus" data-v="${order.orderId}:${next}">Mark ${esc(next.replaceAll('_', ' '))}</button>` : '—',
    ];
  })) : empty('bike', 'No off-premise orders yet', 'New takeout and delivery orders will appear here.');
};
const renderDiscounts = () => {
  const orders = S.discountOrders || [];
  const history = S.discountHistory || [];
  return `<section class="card col rise"><h3>Authorize an order discount</h3><p class="mut">Only owners can apply discounts. Enter a reason; the cashier will see the approved amount at payment.</p>${orders.length ? `<label for="discount-order">Served, unpaid order</label><select id="discount-order">${L(orders, (order) => `<option value="${order.orderId}">#${order.orderId} · ${order.tableNumber ? `Table ${order.tableNumber}` : esc(order.fulfillmentType)} · ${P(order.total)}${Number(order.discountAmount) ? ` · current discount ${P(order.discountAmount)}` : ''}</option>`)}</select><label for="discount-amount">Discount amount</label><input id="discount-amount" type="number" min="0.01" step="0.01"><label for="discount-reason">Reason (required)</label><input id="discount-reason" maxlength="255" placeholder="Reason for the discount"><button class="btn" data-a="saveDiscount">Save owner-authorized discount</button>` : '<p class="mut">Served and unpaid orders will be available for discounts.</p>'}</section><section class="card col rise" style="margin-top:14px"><h3>Active discounted orders</h3>${orders.some((order) => Number(order.discountAmount) > 0) ? tbl(['Order', 'Total', 'Discount', 'Reason'], orders.filter((order) => Number(order.discountAmount) > 0).map((order) => [`#${order.orderId}`, P(order.total), P(order.discountAmount), esc(order.discountReason)])) : '<p class="mut">No active discounts.</p>'}</section><section class="card col rise" style="margin-top:14px"><h3>Discount history</h3>${history.length ? tbl(['Order', 'Order status', 'Total', 'Discount', 'Reason', 'Authorized by', 'When'], history.map((discount) => [`#${discount.orderId}`, esc(discount.orderStatus), P(discount.total), P(discount.amount), esc(discount.reason), esc(discount.authorizedBy), esc(discount.createdAt)])) : '<p class="mut">No discounts have been recorded.</p>'}</section>`;
};
const cateringForm = (booking = null) => `<div class="col">
  <label for="cater-name">Customer name</label><input id="cater-name" maxlength="100" value="${esc(booking?.customerName || '')}" required>
  <label for="cater-phone">Contact phone</label><input id="cater-phone" maxlength="40" type="tel" value="${esc(booking?.contactPhone || '')}" required>
  <label for="cater-at">Event date and time</label><input id="cater-at" type="datetime-local" value="${esc(booking?.eventAt?.replace(' ', 'T').slice(0, 16) || '')}" required>
  <label for="cater-address">Event address</label><input id="cater-address" maxlength="255" value="${esc(booking?.eventAddress || '')}" required>
  <label for="cater-guests">Guest count</label><input id="cater-guests" type="number" min="1" max="999" value="${esc(booking?.guestCount || '')}" required>
  <label for="cater-details">Event details / requests</label><textarea id="cater-details" maxlength="2000">${esc(booking?.details || '')}</textarea>
</div>`;
const renderCatering = () => {
  const bookings = S.catering || [];
  const active = bookings.filter((booking) => !['completed', 'cancelled'].includes(booking.status));
  const history = bookings.filter((booking) => ['completed', 'cancelled'].includes(booking.status));
  const bookingRows = (items) => items.map((booking) => {
    const actions = booking.status === 'pending'
      ? `<button class="btn g" data-a="cateringStatus" data-v="${booking.id}:confirmed">Confirm</button><button class="btn g" data-a="cateringStatus" data-v="${booking.id}:cancelled">Cancel</button>`
      : booking.status === 'confirmed'
        ? `<button class="btn g" data-a="cateringStatus" data-v="${booking.id}:completed">Complete</button><button class="btn g" data-a="cateringStatus" data-v="${booking.id}:cancelled">Cancel</button>`
        : '—';
    const edit = ['pending', 'confirmed'].includes(booking.status)
      ? `<button class="btn g" data-a="editCatering" data-v="${booking.id}">Edit</button>`
      : '';
    return [
      `#${booking.id}`,
      `${esc(booking.customerName)}<br><a href="tel:${esc(booking.contactPhone)}">${esc(booking.contactPhone)}</a>`,
      esc(booking.eventAt),
      esc(booking.eventAddress),
      booking.guestCount,
      `${esc(booking.details || '—')}<br>${chip(booking.status, booking.status === 'confirmed' || booking.status === 'completed' ? 'ok' : booking.status === 'cancelled' ? 'bad' : 'warn')}`,
      `<div class="row">${edit}${actions}</div>`,
    ];
  });
  return `<section class="card col rise"><h3>New catering booking</h3><p class="mut">Capture event contact and service details, then confirm and track the booking through completion.</p>${cateringForm()}<button class="btn" data-a="saveCatering">Create booking</button></section>
    <section class="card col rise"><h3>Upcoming and active bookings</h3>${active.length ? tbl(['Booking', 'Customer / contact', 'Event', 'Location', 'Guests', 'Details / status', 'Actions'], bookingRows(active)) : '<p class="mut">No active catering bookings.</p>'}</section>
    <section class="card col rise"><h3>Booking history</h3>${history.length ? tbl(['Booking', 'Customer / contact', 'Event', 'Location', 'Guests', 'Details / status', 'Actions'], bookingRows(history)) : '<p class="mut">Completed or cancelled bookings will appear here.</p>'}</section>`;
};
const inventoryView = () => {
  const inventory = S.inventory || { ingredients: [], menuItems: [], movements: [] };
  const ingredients = inventory.ingredients || [];
  const activeItems = (inventory.menuItems || []).filter((item) => item.active);
  const missingRecipes = activeItems.filter(
    (item) => !item.recipe.length || item.recipe.some((line) => !line.active || Number(line.quantityPerPortion) <= 0)
  );
  const selectedId = Number(U.recipeMenuId) || missingRecipes[0]?.id || activeItems[0]?.id;
  const selected = activeItems.find((item) => item.id === selectedId);
  const selectedIngredients = new Map((selected?.recipe || []).map((line) => [line.ingredientId, line]));
  return `<div class="card col rise"><h3>Recipe coverage</h3>${missingRecipes.length
    ? `<p class="mut">These active items cannot be ordered until an owner saves a complete recipe with active ingredients and positive quantities. No recipe quantities are prefilled.</p>${L(missingRecipes, (item) => `<div class="row sp">${esc(item.name)}${chip(item.recipe.length ? 'Incomplete recipe' : 'Missing recipe', 'bad')}</div>`)}`
    : '<p class="mut">Every active menu item has a complete recipe.</p>'}</div>
    <div class="two" style="margin-top:14px"><div class="col stag">${ingredients.filter((item) => item.active).length ? L(ingredients.filter((item) => item.active), (item) => {
      const stock = Number(item.stock);
      const threshold = Number(item.lowStockThreshold);
      return `<div class="card"><div class="row sp"><b>${esc(item.name)}</b>${item.lowStock ? chip('Low', 'bad') : chip('OK', 'ok')}</div><div class="mut">${esc(item.stock)} ${esc(item.unit)} in stock, minimum ${esc(item.lowStockThreshold)} ${esc(item.unit)}</div><div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, (stock / (threshold * 2 || 1)) * 100)}%"></i></div><button class="btn g" data-a="archiveIngredient" data-v="${item.id}">Archive ingredient</button></div>`;
    }) : empty('package', 'No ingredients yet', 'Add ingredients before configuring recipes.')}</div>
    <div class="col">
      <div class="card col rise"><h3>Add ingredient</h3><label for="ingredient-name">Ingredient name</label><input id="ingredient-name" maxlength="120" placeholder="Ingredient name"><label for="ingredient-unit">Unit</label><select id="ingredient-unit"><option value="g">Grams (g)</option><option value="ml">Milliliters (mL)</option><option value="each">Each</option></select><label for="ingredient-threshold">Low-stock threshold</label><input id="ingredient-threshold" type="number" min="0" step="0.001" value="0"><label for="ingredient-initial-stock">Initial stock</label><input id="ingredient-initial-stock" type="number" min="0" step="0.001" value="0"><button class="btn" data-a="addIngredient">Create ingredient</button></div>
      <div class="card col rise"><h3>Restock</h3><label for="si">Ingredient</label><select id="si">${L(ingredients.filter((item) => item.active), (item) => `<option value="${item.id}">${esc(item.name)}</option>`)}</select><label for="sa">Amount received</label><input id="sa" type="number" min="0.001" step="0.001" placeholder="Amount"><button class="btn" data-a="addst" ${ingredients.some((item) => item.active) ? '' : 'disabled'}>Save stock received</button></div>
      <div class="card col rise"><h3>Stock adjustment</h3><label for="adjust-ingredient">Ingredient</label><select id="adjust-ingredient">${L(ingredients.filter((item) => item.active), (item) => `<option value="${item.id}">${esc(item.name)}</option>`)}</select><label for="adjust-quantity">Signed change</label><input id="adjust-quantity" type="number" step="0.001" placeholder="e.g. -0.5"><label for="adjust-note">Reason</label><input id="adjust-note" maxlength="255" placeholder="Required note"><button class="btn" data-a="adjustStock" ${ingredients.some((item) => item.active) ? '' : 'disabled'}>Save adjustment</button></div>
    </div></div>
    <section class="card col rise" style="margin-top:14px"><h3>Recipe setup</h3>${activeItems.length ? `<label for="recipe-menu-item">Active menu item</label><select id="recipe-menu-item" onchange="U.recipeMenuId=Number(this.value);render()">${L(activeItems, (item) => `<option value="${item.id}" ${item.id === selectedId ? 'selected' : ''}>${esc(item.name)}${item.recipe.length ? ' · recipe set' : ' · missing recipe'}</option>`)}</select>${ingredients.length ? L(ingredients, (ingredient) => {
      const line = selectedIngredients.get(ingredient.id);
      const ingredientId = `recipe-ingredient-${ingredient.id}`;
      const quantityId = `recipe-quantity-${ingredient.id}`;
      return `<div class="row sp" style="gap:10px;margin-top:8px"><label for="${ingredientId}"><input id="${ingredientId}" type="checkbox" data-recipe-ingredient value="${ingredient.id}" ${line && ingredient.active ? 'checked' : ''} ${ingredient.active ? '' : 'disabled'}> ${esc(ingredient.name)} (${esc(ingredient.unit)}${ingredient.active ? '' : ', inactive'})</label><label for="${quantityId}" class="mut">Per portion</label><input id="${quantityId}" data-recipe-quantity="${ingredient.id}" type="number" min="0.001" step="0.001" value="${esc(line?.quantityPerPortion || '')}" ${ingredient.active ? '' : 'disabled'}></div>`;
    }) : '<p class="mut">Add ingredients above, then enter the actual recipe quantities.</p>'}<button class="btn" data-a="saveRecipe" ${ingredients.some((item) => item.active) ? '' : 'disabled'}>Save recipe</button><p class="mut">Enter the actual amount of each ingredient used for one menu portion.</p>` : '<p class="mut">Add active menu items before setting up recipes.</p>'}</section>
    ${ingredients.some((item) => !item.active) ? `<section class="card col rise"><h3>Archived ingredients</h3>${tbl(['Ingredient', 'Last known stock', 'Action'], ingredients.filter((item) => !item.active).map((item) => [esc(item.name), `${esc(item.stock)} ${esc(item.unit)}`, `<button class="btn g" data-a="restoreIngredient" data-v="${item.id}">Restore</button>`]))}</section>` : ''}
    <section class="card col rise" style="margin-top:14px"><h3>Stock movement history</h3>${inventory.movements?.length ? tbl(['When', 'Ingredient', 'Change', 'Type', 'Staff', 'Note'], inventory.movements.map((item) => [esc(item.createdAt), esc(item.ingredientName), `${esc(item.quantityChange)} ${esc(ingredients.find((entry) => entry.id === item.ingredientId)?.unit || '')}`, esc(item.type), esc(item.staffName || 'System'), esc(item.note || '')])) : '<p class="mut">Stock receipts, adjustments, and order deductions will appear here.</p>'}</section>`;
};
const V = {
  'owner.reports': () => featureNotice('dashboard') + featureNotice('shifts') + (S.featureErrors?.dashboard ? '' : dashboard()),
  'owner.menu': () =>
    tbl(
      ['Item', 'Category', 'Price', 'On sale', 'Effective status', 'Action'],
      MENU.map((m) => [
        ico(m.e) + ' ' + esc(m.n),
        esc(m.c),
        `<input style="width:100px" type="number" min="0.01" step="0.01" value="${m.p}" onchange="A.price(${m.id},this.value)">`,
        `<button class="sw ${m.configuredAvailable ? 'on' : ''}" title="${m.configuredAvailable ? 'Enabled by owner' : 'Disabled by owner'}" data-a="tog" data-v="${m.id}"></button>`,
        m.on ? chip('Available', 'ok') : m.configuredAvailable ? chip('Blocked by stock or recipe', 'warn') : chip('Off sale', 'bad'),
        `<button class="btn g" data-a="archiveMenu" data-v="${m.id}">Archive</button>`,
      ])
    ) +
    `<div class="card row rise" style="flex-wrap:wrap"><input id="mn" maxlength="120" placeholder="New item name" style="flex:2"><input id="mp" type="number" min="0.01" step="0.01" placeholder="Price" style="flex:1"><select id="mc" style="flex:1">${L([...new Map(MENU.map((m) => [m.categoryId, m.c])).entries()], ([id, category]) => `<option value="${id}">${esc(category)}</option>`)}</select><button class="btn" data-a="addm">Add item</button></div>` +
    ((S.archivedMenu || []).length ? `<section class="card col rise"><h3>Archived menu items</h3>${tbl(['Item', 'Category', 'Price', 'Action'], S.archivedMenu.map((item) => [esc(item.name), esc(item.category), P(item.price), `<button class="btn g" data-a="restoreMenu" data-v="${item.id}">Restore</button>`]))}</section>` : ''),
  'owner.stock': () => inventoryView(),
  'owner.staff': () =>
    tbl(
      ['Name', 'Role', 'Status', 'Actions'],
      T.staff.map((s) => [
        esc(s[0]),
        esc(s[1]),
        chip(s[2] ? 'Active' : 'Inactive', s[2] ? 'ok' : 'bad'),
        `<div class="row"><button class="btn g" data-a="editStaff" data-v="${s[3]}">Edit</button><button class="btn g" data-a="toggleStaff" data-v="${s[3]}:${s[2] ? 'deactivate' : 'activate'}">${s[2] ? 'Deactivate' : 'Reactivate'}</button></div>`,
      ])
    ) +
    `<div class="card col rise"><div class="row"><input id="sn" maxlength="100" placeholder="Name" style="flex:2"><select id="sr" style="flex:1"><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option><option value="cashier">Cashier</option><option value="owner">Owner</option></select><input id="spin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="4-digit PIN" style="flex:1"><button class="btn" data-a="addstaff">Create account</button></div><input id="reactivation-pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="New PIN required to reactivate an account"></div>`,
  'owner.deliv': () => S.featureErrors?.delivery ? featureNotice('delivery') : renderDeliveries(),
  'owner.cater': () => S.featureErrors?.catering ? featureNotice('catering') : renderCatering(),
  'owner.fb': () => {
    const feedback = S.feedback || [];
    return S.featureErrors?.feedback ? featureNotice('feedback') : (feedback.length ? tbl(['When', 'Rating', 'Comment'], feedback.map((item) => [
      esc(item.createdAt),
      `${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}`,
      esc(item.comment || 'No comment'),
    ])) : empty('star', 'No feedback yet', 'Anonymous customer ratings and optional comments will appear here.'));
  },
  'owner.log': () => {
    const events = S.audit || [];
    return S.featureErrors?.audit ? featureNotice('audit') : (events.length ? tbl(['When', 'Staff', 'Action', 'Record', 'Details'], events.map((event) => [
      esc(event.createdAt),
      esc(event.staffName || 'System'),
      esc(event.action),
      `${esc(event.entityType)}${event.entityId ? ` #${event.entityId}` : ''}`,
      esc(JSON.stringify(event.details)),
    ])) : empty('history', 'No activity recorded yet', 'Payment and inventory changes will appear here.'));
  },
  'owner.disc': () => S.featureErrors?.discounts ? featureNotice('discounts') : renderDiscounts(),
  'owner.qr': () =>
    (/^(localhost|127\.|192\.168\.)|^$/.test(location.hostname) ? '<p class="mut rise">These codes point at this computer. Open this page from your real website address before printing them.</p>' : '') +
    `<div class="grid stag">${L(TB, (n) => `<div class="card hov" style="text-align:center">${qr(n)}<b>Table ${n}</b><div class="mut" style="word-break:break-all">${esc(qrUrl(n))}</div><a class="btn g w" style="margin-top:8px;display:block" href="${esc(qrUrl(n))}" target="_blank" rel="noopener">Open customer page</a><button class="btn w" style="margin-top:8px" data-a="rotateQr" data-v="${n}">Rotate QR code</button></div>`)}</div>`,
  'owner.set': () => Object.keys(S.featureErrors || {}).map(featureNotice).join('') + `<div class="card col rise"><h3>First-run setup</h3><p class="mut">Use this checklist before service starts. Configuration stays in your local ignored config file; this screen never displays database credentials.</p><ol><li>Start Apache and MariaDB/MySQL in XAMPP.</li><li>Do not overwrite an existing <code>config.local.php</code>. If creating a new one, set its intended database and credentials.</li><li>Choose a dedicated application database and verify the configured target before applying migrations. Do not apply these changes to the retained <code>lanay_db</code>.</li><li>Create the first owner with <code>php tools/create_staff.php owner "Store Owner"</code>.</li><li>Sign in, enter actual ingredient quantities for every active menu item, and verify stock before enabling QR ordering. Unconfigured recipes remain unavailable.</li></ol><div class="row sp"><b>Connection check</b>${chip(S.health?.database === 'connected' ? 'API and database connected' : 'Unavailable', S.health?.database === 'connected' ? 'ok' : 'bad')}</div><p class="mut">${S.health?.checkedAt ? `Checked ${esc(S.health.checkedAt)}` : 'Connection is verified during each data refresh.'}</p><button class="btn g" data-a="retrySync">Check again</button></div><div class="card col rise"><h3>Routine backups</h3><p>After a dedicated application database is created and configured, set up a daily 2:00 AM backup and a Sunday 3:00 AM restore test into an isolated database. Never target <code>lanay_db</code>. Credentials are DPAPI-protected for this Windows user.</p><code>powershell -ExecutionPolicy Bypass -File tools\\setup_scheduled_backups.ps1 -Database lanay_ui_dev</code><p class="mut">Backups go to C:\\LanayBackups. If MariaDB reports a crashed grant table, stop and have an administrator repair it; do not use root for unattended tasks. This app screen does not modify config.local.php.</p></div>`,
};
let cateringSaving = false;
async function saveCateringRecord(bookingId) {
  if (cateringSaving) return;
  const root = bookingId === null ? document : $('.mask');
  const booking = {
    customerName: $('#cater-name', root)?.value.trim(),
    contactPhone: $('#cater-phone', root)?.value.trim(),
    eventAt: $('#cater-at', root)?.value,
    eventAddress: $('#cater-address', root)?.value.trim(),
    guestCount: Number($('#cater-guests', root)?.value),
    details: $('#cater-details', root)?.value.trim() || '',
  };
  if (!booking.customerName || !booking.contactPhone || !booking.eventAt
    || !booking.eventAddress || !Number.isInteger(booking.guestCount)
    || booking.guestCount < 1 || booking.guestCount > 999) {
    return toast('Complete the customer, contact, event time, address, and guest count.');
  }
  cateringSaving = true;
  let saved = false;
  try {
    await Backend.request('catering.php', {
      method: 'POST',
      body: { action: bookingId === null ? 'create' : 'update', ...(bookingId === null ? {} : { id: bookingId }), ...booking },
    });
    saved = true;
    if (bookingId !== null) shut();
    await loadBackendState();
    render();
    toast(bookingId === null ? 'Catering booking created.' : 'Catering booking updated.');
  } catch (error) {
    toast(saved ? `Booking saved, but the latest data could not be loaded: ${error.message}` : error.message);
  } finally {
    cateringSaving = false;
  }
}
const A = {
  ...A_COMMON,
  closeModal: () => shut(),
  editStaff: (id) => {
    const account = T.staff.find((staff) => staff[3] === Number(id));
    if (!account) return toast('That staff account could not be found.');
    modal(`<h3>Edit ${esc(account[0])}</h3>
      <label for="edit-staff-name">Name</label><input id="edit-staff-name" maxlength="100" value="${esc(account[0])}">
      <label for="edit-staff-role">Role</label><select id="edit-staff-role">${L(['waiter', 'kitchen', 'cashier', 'owner'], (role) => `<option value="${role}" ${role === account[1] ? 'selected' : ''}>${role}</option>`)}</select>
      <label for="edit-staff-pin">New 4-digit PIN (optional unless changing role)</label><input id="edit-staff-pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password">
      <div class="row"><button class="btn" data-a="saveStaff" data-v="${account[3]}">Save changes</button><button class="btn g" data-a="closeModal">Cancel</button></div>`);
  },
  saveStaff: async (id) => {
    const name = $('#edit-staff-name')?.value.trim();
    const role = $('#edit-staff-role')?.value;
    const pin = $('#edit-staff-pin')?.value || '';
    if (!name) return toast('Enter a staff name.');
    if (pin && !/^\d{4}$/.test(pin)) return toast('Enter a 4-digit PIN or leave it blank.');
    try {
      await Backend.request('staff.php', {
        method: 'POST',
        body: { action: 'update', id: Number(id), name, role, pin },
      });
      shut();
      await loadBackendState();
      render();
      toast('Staff account updated.');
    } catch (error) {
      toast(error.message);
    }
  },
  archiveMenu: (id) => {
    const item = M(id);
    if (!item) return toast('Menu item was not found.');
    modal(`<h3>Archive ${esc(item.n)}?</h3><p class="mut">This removes the item from the active menu. Existing order history is preserved, and you can restore it later.</p><div class="row"><button class="btn" data-a="confirmArchiveMenu" data-v="${item.id}">Archive item</button><button class="btn g" data-a="closeModal">Cancel</button></div>`);
  },
  confirmArchiveMenu: async (id) => {
    try {
      await Backend.request('menu.php', { method: 'POST', body: { action: 'archive', id: Number(id) } });
      shut();
      await loadBackendState();
      render();
      toast('Menu item archived.');
    } catch (error) {
      toast(error.message);
    }
  },
  restoreMenu: async (id) => {
    try {
      await Backend.request('menu.php', { method: 'POST', body: { action: 'restore', id: Number(id) } });
      await loadBackendState();
      render();
      toast('Menu item restored. Check its availability and recipe before service.');
    } catch (error) {
      toast(error.message);
    }
  },
  archiveIngredient: (id) => {
    const ingredient = S.inventory?.ingredients.find((item) => item.id === Number(id));
    if (!ingredient) return toast('Ingredient was not found.');
    modal(`<h3>Archive ${esc(ingredient.name)}?</h3><p class="mut">This preserves its stock history and recipe links, but any menu items using it will be unavailable until it is restored.</p><div class="row"><button class="btn" data-a="confirmArchiveIngredient" data-v="${ingredient.id}">Archive ingredient</button><button class="btn g" data-a="closeModal">Cancel</button></div>`);
  },
  confirmArchiveIngredient: async (id) => {
    try {
      await Backend.request('inventory.php', {
        method: 'POST',
        body: { action: 'archiveIngredient', id: Number(id) },
      });
      shut();
      await loadBackendState();
      render();
      toast('Ingredient archived.');
    } catch (error) {
      toast(error.message);
    }
  },
  restoreIngredient: async (id) => {
    try {
      await Backend.request('inventory.php', {
        method: 'POST',
        body: { action: 'restoreIngredient', id: Number(id) },
      });
      await loadBackendState();
      render();
      toast('Ingredient restored. Check its stock and recipes.');
    } catch (error) {
      toast(error.message);
    }
  },
  editCatering: (id) => {
    const booking = (S.catering || []).find((item) => item.id === Number(id));
    if (!booking) return toast('Catering booking was not found.');
    modal(`<h3>Edit booking #${booking.id}</h3>${cateringForm(booking)}<div class="row"><button class="btn" data-a="updateCatering" data-v="${booking.id}">Save booking</button><button class="btn g" data-a="closeModal">Cancel</button></div>`);
  },
  saveCatering: async () => saveCateringRecord(null),
  updateCatering: async (id) => saveCateringRecord(Number(id)),
  cateringStatus: (value) => {
    const [id, status] = value.split(':');
    const booking = (S.catering || []).find((item) => item.id === Number(id));
    if (!booking) return toast('Catering booking was not found.');
    const verb = status === 'confirmed' ? 'confirm' : status === 'completed' ? 'mark complete' : 'cancel';
    modal(`<h3>${verb[0].toUpperCase() + verb.slice(1)} booking #${booking.id}?</h3><p class="mut">${esc(booking.customerName)} · ${esc(booking.eventAt)} · ${booking.guestCount} guests</p><div class="row"><button class="btn" data-a="confirmCateringStatus" data-v="${booking.id}:${status}">Continue</button><button class="btn g" data-a="closeModal">Keep booking</button></div>`);
  },
  confirmCateringStatus: async (value) => {
    const [id, status] = value.split(':');
    try {
      await Backend.request('catering.php', {
        method: 'POST',
        body: { action: 'status', id: Number(id), status },
      });
      shut();
      await loadBackendState();
      render();
      toast(`Catering booking ${status}.`);
    } catch (error) {
      toast(error.message);
    }
  },
  tog: async (id) => {
    const item = M(id);
    if (!item) return;
    try {
      await Backend.request('menu.php', {
        method: 'POST',
        body: { action: 'availability', id: item.id, available: !item.configuredAvailable },
      });
      await loadBackendState();
      render();
    } catch (error) {
      toast(error.message);
    }
  },
  price: async (id, value) => {
    const item = M(id);
    const price = Number(value);
    if (!item || !Number.isFinite(price) || price <= 0) return toast('Enter a valid price.');
    try {
      await Backend.request('menu.php', {
        method: 'POST',
        body: {
          action: 'save',
          id: item.id,
          name: item.n,
          categoryId: item.categoryId,
          price: String(value),
          portionsLeft: item.portionsLeft,
          available: Boolean(item.configuredAvailable),
        },
      });
      await loadBackendState();
      render();
      toast('Price saved');
    } catch (error) {
      toast(error.message);
    }
  },
  addm: async () => {
    const n = $('#mn').value,
      p = $('#mp').value,
      categoryId = Number($('#mc').value);
    if (!n || !p) return toast('Enter a name and price');
    try {
      await Backend.request('menu.php', {
        method: 'POST',
        body: { action: 'save', name: n, price: p, categoryId, portionsLeft: null, available: true },
      });
      await loadBackendState();
      render();
    } catch (error) {
      toast(error.message);
    }
  },
  addst: async () => {
    const a = +$('#sa').value;
    if (!Number.isFinite(a) || a <= 0) return toast('Enter a positive amount');
    try {
      await Backend.request('inventory.php', {
        method: 'POST',
        body: { action: 'restock', id: Number($('#si').value), quantity: String(a) },
      });
      await loadBackendState();
      render();
      toast('Stock saved');
    } catch (error) {
      toast(error.message);
    }
  },
  adjustStock: async () => {
    const change = $('#adjust-quantity')?.value;
    const note = $('#adjust-note')?.value.trim();
    const id = Number($('#adjust-ingredient')?.value);
    if (!id || !change || !note) return toast('Select an ingredient and enter a signed amount and reason.');
    try {
      await Backend.request('inventory.php', {
        method: 'POST',
        body: { action: 'adjust', id, change, note },
      });
      await loadBackendState();
      render();
      toast('Stock adjustment saved.');
    } catch (error) {
      toast(error.message);
    }
  },
  addIngredient: async () => {
    const name = $('#ingredient-name').value.trim();
    const initialStock = $('#ingredient-initial-stock').value;
    const lowStockThreshold = $('#ingredient-threshold').value;
    if (!name) return toast('Enter an ingredient name.');
    try {
      await Backend.request('inventory.php', {
        method: 'POST',
        body: {
          action: 'saveIngredient',
          name,
          unit: $('#ingredient-unit').value,
          initialStock,
          lowStockThreshold,
        },
      });
      await loadBackendState();
      render();
      toast('Ingredient created');
    } catch (error) {
      toast(error.message);
    }
  },
  saveRecipe: async () => {
    const menuItemId = Number($('#recipe-menu-item')?.value);
    const ingredients = $$('[data-recipe-ingredient]:checked').map((checkbox) => ({
      ingredientId: Number(checkbox.value),
      quantityPerPortion: $(`[data-recipe-quantity="${checkbox.value}"]`)?.value || '',
    }));
    if (!menuItemId || !ingredients.length) return toast('Select at least one ingredient for this recipe.');
    if (ingredients.some((line) => !Number.isFinite(Number(line.quantityPerPortion)) || Number(line.quantityPerPortion) <= 0)) {
      return toast('Enter a positive quantity for every selected ingredient.');
    }
    try {
      await Backend.request('inventory.php', {
        method: 'POST',
        body: { action: 'saveRecipe', menuItemId, ingredients },
      });
      await loadBackendState();
      render();
      toast('Recipe saved');
    } catch (error) {
      toast(error.message);
    }
  },
  saveDiscount: async () => {
    const orderId = Number($('#discount-order')?.value);
    const amount = $('#discount-amount')?.value;
    const reason = $('#discount-reason')?.value.trim();
    if (!orderId || !amount || !reason) return toast('Choose an order and enter a discount amount and reason.');
    try {
      await Backend.request('discounts.php', {
        method: 'POST',
        body: { orderId, amount, reason },
      });
      await loadBackendState();
      render();
      toast('Owner discount saved.');
    } catch (error) {
      toast(error.message);
    }
  },
  deliveryStatus: async (value) => {
    const [orderId, status] = value.split(':');
    try {
      await Backend.request('delivery.php', {
        method: 'POST',
        body: { orderId: Number(orderId), status },
      });
      await loadBackendState();
      render();
      toast(`Order #${orderId} marked ${status.replace(/_/g, ' ')}.`);
    } catch (error) {
      toast(error.message);
    }
  },
  addstaff: async () => {
    if (!$('#sn').value.trim()) return toast('Enter a name');
    if (!/^\d{4}$/.test($('#spin').value)) return toast('Enter a 4-digit PIN');
    try {
      await Backend.request('staff.php', {
        method: 'POST',
        body: {
          action: 'create',
          name: $('#sn').value.trim(),
          role: $('#sr').value,
          pin: $('#spin').value,
        },
      });
      await loadBackendState();
      render();
      toast('Staff account created');
    } catch (error) {
      toast(error.message);
    }
  },
  toggleStaff: async (value) => {
    const [id, action] = value.split(':');
    const body = { action, id: Number(id) };
    if (action === 'activate') {
      const pin = $('#reactivation-pin').value;
      if (!/^\d{4}$/.test(pin)) return toast('Enter a new 4-digit PIN to reactivate this account.');
      body.pin = pin;
    }
    try {
      await Backend.request('staff.php', { method: 'POST', body });
      await loadBackendState();
      render();
      toast(action === 'activate' ? 'Staff account reactivated' : 'Staff account deactivated');
    } catch (error) {
      toast(error.message);
    }
  },
  rotateQr: async (tableNumber) => {
    try {
      await Backend.request('table-qr.php', {
        method: 'POST',
        body: { action: 'rotate', tableNumber: Number(tableNumber) },
      });
      await loadBackendState();
      render();
      toast(`Table ${tableNumber} QR code rotated`);
    } catch (error) {
      toast(error.message);
    }
  },
  closeDay: async () => {
    const openingFloat = $('#opening-float')?.value;
    const countedCash = $('#counted-cash')?.value;
    if (openingFloat === '' || countedCash === '') return toast('Enter both the opening float and counted cash.');
    try {
      await Backend.request('owner-dashboard.php', {
        method: 'POST',
        body: { openingFloat, countedCash },
      });
      await loadBackendState();
      render();
      toast('Cash reconciliation saved.');
    } catch (error) {
      toast(error.message);
    }
  },
};
boot();
