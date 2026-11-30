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
      ['disc', 'Discount log', 'badge-percent'],
      ['qr', 'Table QR', 'qr-code'],
      ['set', 'Settings', 'settings'],
    ],
  },
};
const alerts = () => T.stock.filter((s) => s[2] <= s[3]).map((s) => `Low stock: ${s[0]}`);
const V = {
  'owner.reports': () => empty('chart-line', 'Reports are not connected', 'The backend does not currently expose sales-report data.'),
  'owner.menu': () =>
    tbl(
      ['Item', 'Category', 'Price', 'On sale'],
      MENU.map((m) => [
        ico(m.e) + ' ' + esc(m.n),
        esc(m.c),
        `<input style="width:100px" type="number" min="0.01" step="0.01" value="${m.p}" onchange="A.price(${m.id},this.value)">`,
        `<button class="sw ${m.on ? 'on' : ''}" data-a="tog" data-v="${m.id}"></button>`,
      ])
    ) +
    `<div class="card row rise" style="flex-wrap:wrap"><input id="mn" maxlength="120" placeholder="New item name" style="flex:2"><input id="mp" type="number" min="0.01" step="0.01" placeholder="Price" style="flex:1"><select id="mc" style="flex:1">${L([...new Map(MENU.map((m) => [m.categoryId, m.c])).entries()], ([id, category]) => `<option value="${id}">${esc(category)}</option>`)}</select><button class="btn" data-a="addm">Add item</button></div>`,
  'owner.stock': () =>
    `<div class="two"><div class="col stag">${T.stock.length ? L(T.stock, (s) => `<div class="card"><div class="row sp"><b>${esc(s[0])}</b>${s[2] <= s[3] ? chip('Low', 'bad') : chip('OK', 'ok')}</div><div class="mut">${s[2]} ${esc(s[1])} in stock, minimum ${s[3]} ${esc(s[1])}</div><div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, (s[2] / (s[3] * 2 || 1)) * 100)}%"></i></div></div>`) : empty('package', 'No ingredients yet', 'Add an ingredient to start tracking stock.')}</div><div class="col"><div class="card col rise"><h3>Add ingredient</h3><input id="ingredient-name" maxlength="120" placeholder="Ingredient name"><select id="ingredient-unit"><option value="g">Grams (g)</option><option value="ml">Milliliters (mL)</option><option value="each">Each</option></select><input id="ingredient-threshold" type="number" min="0" step="0.001" value="0" placeholder="Low-stock threshold"><input id="ingredient-initial-stock" type="number" min="0" step="0.001" value="0" placeholder="Initial stock"><button class="btn" data-a="addIngredient">Create ingredient</button></div><div class="card col rise"><h3>Restock</h3><select id="si">${L(T.stock, (s) => `<option value="${s[4]}">${esc(s[0])}</option>`)}</select><input id="sa" type="number" min="0.001" step="0.001" placeholder="Amount"><button class="btn" data-a="addst" ${T.stock.length ? '' : 'disabled'}>Save stock received</button></div><a class="btn g" href="screens/owner/inventory.html">Manage recipes and stock history</a></div></div>`,
  'owner.staff': () =>
    tbl(
      ['Name', 'Role', 'Status', ''],
      T.staff.map((s) => [
        esc(s[0]),
        esc(s[1]),
        chip(s[2] ? 'Active' : 'Inactive', s[2] ? 'ok' : 'bad'),
        `<button class="btn g" data-a="toggleStaff" data-v="${s[3]}:${s[2] ? 'deactivate' : 'activate'}">${s[2] ? 'Deactivate' : 'Reactivate'}</button>`,
      ])
    ) +
    `<div class="card col rise"><div class="row"><input id="sn" maxlength="100" placeholder="Name" style="flex:2"><select id="sr" style="flex:1"><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option><option value="cashier">Cashier</option><option value="owner">Owner</option></select><input id="spin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="4-digit PIN" style="flex:1"><button class="btn" data-a="addstaff">Create account</button></div><input id="reactivation-pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="New PIN required to reactivate an account"></div>`,
  'owner.deliv': () => empty('bike', 'Delivery is not connected', 'The backend does not currently store delivery orders.'),
  'owner.cater': () => empty('party-popper', 'Catering is not connected', 'The backend does not currently store catering bookings.'),
  'owner.fb': () => empty('star', 'Feedback is not connected', 'The backend does not currently store customer feedback.'),
  'owner.log': () => empty('history', 'Activity log is not connected', 'The backend does not currently expose an activity log.'),
  'owner.disc': () => empty('badge-percent', 'Discounts are not connected', 'The backend does not currently record discounts.'),
  'owner.qr': () =>
    (/^(localhost|127\.|192\.168\.)|^$/.test(location.hostname) ? '<p class="mut rise">These codes point at this computer. Open this page from your real website address before printing them.</p>' : '') +
    `<div class="grid stag">${L(TB, (n) => `<div class="card hov" style="text-align:center">${qr(n)}<b>Table ${n}</b><div class="mut" style="word-break:break-all">${esc(qrUrl(n))}</div><a class="btn g w" style="margin-top:8px;display:block" href="${esc(qrUrl(n))}" target="_blank" rel="noopener">Open customer page</a><button class="btn w" style="margin-top:8px" data-a="rotateQr" data-v="${n}">Rotate QR code</button></div>`)}</div>`,
  'owner.set': () => empty('settings', 'Settings are not connected', 'The backend does not currently store system settings.'),
};
const A = {
  ...A_COMMON,
  tog: async (id) => {
    const item = M(id);
    if (!item) return;
    try {
      await Backend.request('menu.php', {
        method: 'POST',
        body: { action: 'availability', id: item.id, available: !item.on },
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
          available: Boolean(item.on),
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
  dst: () => toast('Delivery management is not connected to the backend yet.'),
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
  set: () => toast('Settings are not connected to the backend yet.'),
};
boot();
