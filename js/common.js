const $ = (q, e = document) => e.querySelector(q),
  $$ = (q, e = document) => [...e.querySelectorAll(q)];
const L = (a, f) => a.map(f).join('');
const ico = (n, c) => `<svg class="i ${c || ''}"><use href="icons.svg#i-${n}"/></svg>`;

const P = (n) =>
  '₱' + (+n).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const ago = (t) => Math.max(1, Math.round((Date.now() - t) / 6e4)) + ' min';
const parseDate = (value) => new Date(String(value).replace(' ', 'T')).getTime();

const M = (id) => MENU.find((m) => m.id == id);
const linePrice = ([id, , price]) => Number(price ?? M(id)?.p ?? 0);
const sum = (order) => {
  if (!Array.isArray(order) && order.total !== undefined) return Number(order.total);
  const items = Array.isArray(order) ? order : order.it;
  return items.reduce((total, item) => total + linePrice(item) * item[1], 0);
};
const locationLabel = (order) =>
  order.tb ? `Table ${order.tb}` : order.fulfillmentType === 'delivery' ? 'Delivery' : 'Takeout';
const lines = (o) => o.it.map(([i, q, , name]) => q + '× ' + esc(name || M(i)?.n || 'Menu item')).join(', ');
const live = () => S.orders.filter((o) => o.st != 'paid' && o.st != 'cancelled');
const lg = (t) => T.log.unshift([clock(), R[me].n, t]);
const chip = (t, c) => `<span class="chip ${c || ''}">${esc(t)}</span>`;
const tabs = (a, cur, arr) =>
  `<div class="row rise" style="flex-wrap:wrap">${L(arr, ([k, l]) => `<button class="pill ${cur == k ? 'on' : ''}" data-a="${esc(a)}" data-v="${esc(k)}">${esc(l)}</button>`)}</div>`;
const tbl = (h, rows) =>
  `<div class="card rise" style="overflow:auto"><table><tr>${L(h, (x) => `<th>${x}</th>`)}</tr>${L(rows, (r) => `<tr>${L(r, (c) => `<td>${c}</td>`)}</tr>`)}</table></div>`;
const stat = (l, v, pre) =>
  `<div class="card"><span class="mut">${l}</span><div class="big" ${typeof v == 'number' ? `data-n="${v}" data-pre="${pre || ''}"` : ''}>${typeof v == 'number' ? (pre || '') + v.toLocaleString('en') : v}</div></div>`;
const tstat = (n) => {
  const o = live().filter((o) => o.tb == n);
  return !o.length
    ? ['Free', 'ok']
    : S.bill.includes(n)
      ? ['Needs bill', 'bad']
      : o.every((o) => o.st == 'served')
        ? ['Eating', 'info']
        : ['Ordering', 'warn'];
};
const cur = () => U.cur || (U.cur = { tb: 0, it: [] });
const qn = (id) => (cur().it.find((x) => x[0] == id) || [0, 0])[1];
const pic = (m) => `<svg class="ph" viewBox="0 0 200 120"><use href="icons.svg#ph"/></svg>` + (m.img ? `<img src="${IMG_DIR + esc(m.img)}" alt="${esc(m.n)}" onerror="this.remove()">` : '');
const dish = (m) =>
  `<div class="card hov fl ${m.on ? '' : 'off'}"><div class="dish c-${String(m.c).replace(/[^a-z0-9_-]/gi, '')}">${pic(m)}</div><b style="display:block;margin:10px 0 4px">${esc(m.n)}</b><div class="row sp push"><b style="color:var(--ac)">${P(m.p)}</b>${m.on ? `<div class="qty"><button data-a="sub" data-v="${m.id}">−</button><b>${qn(m.id)}</b><button class="p" data-a="add" data-v="${m.id}">+</button></div>` : chip('Sold out', 'bad')}</div></div>`;
const browse = () =>
  `<input class="rise" placeholder="Search the menu" oninput="$$('.menu>.card').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(this.value.toLowerCase()))">` +
  tabs(
    'cat',
    U.cat || 'All',
    ['All', ...CATS].map((c) => [c, c])
  ) +
  `<div class="grid stag menu">${L(
    MENU.filter((m) => !U.cat || U.cat == 'All' || m.c == U.cat),
    dish
  )}</div>`;
const steps = (s) => {
  const k = ['new', 'preparing', 'ready', 'served'];
  return `<div class="row">${L(['Sent', 'Preparing', 'Ready', 'Served'], (x, i) => `<div class="step ${i <= k.indexOf(s) ? 'on' : ''}"><i></i>${x}</div>`)}</div>`;
};
const qr = (n) => {
  const q = qrcode(0, 'M'),
    m = 2;
  q.addData(qrUrl(n));
  q.make();
  const c = q.getModuleCount();
  let r = '';
  for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) if (q.isDark(y, x)) r += `<rect x="${x + m}" y="${y + m}" width="1" height="1"/>`;
  return `<svg viewBox="0 0 ${c + 2 * m} ${c + 2 * m}" width="140" style="display:block;margin:0 auto 8px;background:#fff">${r}</svg>`;
};
const qrUrl = (n) => {
  const table = (S.qrTables || []).find((entry) => entry.number === n);
  return table
    ? new URL('customer/index.html?token=' + encodeURIComponent(table.token), location.href).href
    : new URL('customer/index.html', location.href).href;
};
const empty = (e, t, d) =>
  `<div class="card rise" style="text-align:center;padding:48px"><div class="eic">${ico(e)}</div><b>${esc(t)}</b><p class="mut">${esc(d)}</p></div>`;

const shell = (anim) => {
  const r = R[me],
    nav = L(
      r.nav,
      ([k, l, i]) =>
        `<button class="nav ${k == scr ? 'on' : ''}" data-a="go" data-v="${k}"><b>${ico(i)}</b><span>${l}</span></button>`
    ),
    page = `<div class="page ${anim ? 'in' : ''}">${V[me + '.' + scr]()}</div>`;
  const al = alerts().length;
  const status = S.connection || { state: 'checking' };
  const connection = `<div class="connection ${status.state === 'error' ? 'error' : 'ok'}" role="status"><span>${status.state === 'error' ? 'Connection issue' : status.state === 'connected' ? 'API + database connected' : 'Checking connection'}</span>${status.updatedAt ? `<small>Last refresh ${esc(status.updatedAt)}</small>` : ''}${status.state === 'error' ? `<button class="btn g" data-a="retrySync">Retry</button>` : ''}</div>`;
  return `<div class="shell"><aside class="side"><img class="brand-s" src="${LOGO}" alt="Lanay Restaurant">${nav}<button class="nav" style="margin-top:auto" data-a="out"><b>${ico('log-out')}</b><span>Sign out</span></button></aside><main class="main"><header class="top"><img class="brand-t" src="${LOGO}" alt=""><h1>${r.nav.find((n) => n[0] == scr)[1]}</h1>${connection}${chip(r.n)}<button class="btn g ${al ? 'ping' : ''}" data-a="bell" aria-label="Alerts">${ico('bell')} ${al || ''}</button></header>${page}</main></div>`;
};
const login = (anim) => {
  const r = R[ROLE];
  return `<div class="login ${anim ? 'in' : ''}"><img class="brand rise" src="${LOGO}" alt="Lanay Restaurant"><h2 class="rise">${r.n}</h2><p class="mut rise">Enter your 4-digit PIN.</p><div class="row dots rise">${L([0, 1, 2, 3], (i) => `<i class="${i < U.pin.length ? 'f' : ''}"></i>`)}</div><div class="pad rise">${L(['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'], (k) => (k ? `<button data-a="key" data-v="${k}" ${U.busy ? 'disabled' : ''}>${k}</button>` : '<span></span>'))}</div>${U.error ? `<p class="mut" role="alert">${esc(U.error)}</p>` : ''}<a class="btn g" href="index.html">Back to roles</a></div>`;
};
let me = null,
  scr = '',
  U = {},
  refreshTimer = null;
function setConnectionError(message) {
  S.connection = { state: 'error', message, updatedAt: S.connection?.updatedAt || '' };
  if (me && !$('.mask')) draw();
}
window.addEventListener('lanay:connection-error', (event) => {
  setConnectionError(event.detail?.message || 'The API or database is unavailable.');
});
function render(a) {
  draw(a);
}
function menuIcon(category) {
  return ({ Sushi: 'sushi', Japanese: 'soup', Korean: 'cooking-pot', Filipino: 'chef-hat' })[category] || 'utensils';
}
function menuRecord(item) {
  return {
    id: Number(item.id),
    categoryId: Number(item.categoryId),
    n: item.name,
    p: Number(item.price),
    c: item.category,
    e: menuIcon(item.category),
    d: '',
    on: item.available ? 1 : 0,
    configuredAvailable: Boolean(item.isAvailable),
    recipeConfigured: Boolean(item.recipeConfigured),
    portionsLeft: item.portionsLeft,
  };
}
function menuLine(name, price) {
  let item = MENU.find((candidate) => candidate.n === name);
  if (!item) {
    item = { id: 0, n: name, p: Number(price), c: 'Other', e: 'utensils', on: 0 };
  }
  return item;
}
async function loadBackendState(retryOwnerFeatures = false) {
  S.featureErrors = S.featureErrors || {};
  const [menuResult, orderResult] = await Promise.all([
    Backend.request('menu.php'),
    Backend.request('orders.php'),
  ]);
  const menu = menuResult.items.map(menuRecord);
  MENU.splice(0, MENU.length, ...menu);
  CATS.splice(0, CATS.length, ...new Set(menu.map((item) => item.c)));
  S.orders = orderResult.orders.map((order) => ({
    id: Number(order.id),
    tb: order.tableNumber === null ? 0 : Number(order.tableNumber),
    fulfillmentType: order.fulfillmentType || 'dine_in',
    deliveryAddress: order.deliveryAddress || '',
    deliveryFee: Number(order.deliveryFee || 0),
    deliveryStatus: order.deliveryStatus || '',
    discountAmount: Number(order.discountAmount || 0),
    discountReason: order.discountReason || '',
    guests: Number(order.guests),
    st: order.status,
    t: parseDate(order.created_at),
    total: Number(order.total),
    it: order.items.map((line) => {
      const item = menuLine(line.name, line.price);
      return [item.id, Number(line.quantity), Number(line.price), line.name];
    }),
  }));
  S.bill = [];
  S.calls = [];
  if (['waiter', 'cashier', 'owner'].includes(ROLE)) {
    try {
      const requestResult = await Backend.request('service-requests.php');
      S.calls = requestResult.requests.map((request) => ({
        id: request.id,
        tb: request.tableNumber,
        type: request.type,
        w: request.type === 'bill' ? 'requested the bill' : 'called for a waiter',
        createdAt: request.createdAt,
      }));
      delete S.featureErrors.serviceRequests;
    } catch (error) {
      S.featureErrors.serviceRequests = error.message;
    }
  }

  if (['waiter', 'cashier', 'owner'].includes(ROLE)) {
    const { tables } = await Backend.request('tables.php');
    TB.splice(0, TB.length, ...tables.map((table) => table.number));
    SEATS.splice(0, SEATS.length, ...tables.map((table) => table.seats));
  }

  if (ROLE === 'owner') {
    const ownerFeature = async (key, endpoint, fallback) => {
      if (!retryOwnerFeatures && S.featureErrors[key]) return fallback;
      try {
        const result = await Backend.request(endpoint);
        delete S.featureErrors[key];
        return result;
      } catch (error) {
        S.featureErrors[key] = error.message;
        return fallback;
      }
    };
    const [inventory, staff, qr, dashboard, audit, health, deliveries, discounts, feedback, shiftData, catering, menuData] = await Promise.all([
      Backend.request('inventory.php'),
      Backend.request('staff.php'),
      Backend.request('table-qr.php'),
      ownerFeature('dashboard', 'owner-dashboard.php', {}),
      ownerFeature('audit', 'audit.php', { events: [] }),
      ownerFeature('health', 'health.php', { database: 'error' }),
      ownerFeature('delivery', 'delivery.php', { orders: [] }),
      ownerFeature('discounts', 'discounts.php', { orders: [], history: [] }),
      ownerFeature('feedback', 'customer-feedback.php', { feedback: [] }),
      ownerFeature('shifts', 'cashier-shifts.php', { shifts: [] }),
      ownerFeature('catering', 'catering.php', { bookings: [] }),
      Backend.request('menu.php?archived=1'),
    ]);
    T.stock = inventory.ingredients
      .filter((ingredient) => ingredient.active)
      .map((ingredient) => [
        ingredient.name,
        ingredient.unit,
        Number(ingredient.stock),
        Number(ingredient.lowStockThreshold),
        ingredient.id,
      ]);
    S.inventory = inventory;
    T.staff = staff.staff.map((account) => [
      account.name,
      account.role,
      account.active,
      account.id,
    ]);
    S.qrTables = qr.tables;
    S.dashboard = dashboard;
    S.audit = audit.events;
    S.health = health;
    S.deliveries = deliveries.orders;
    S.discountOrders = discounts.orders;
    S.discountHistory = discounts.history || [];
    S.feedback = feedback.feedback;
    S.shiftData = shiftData;
    S.catering = catering.bookings;
    S.archivedMenu = menuData.items.filter((item) => !item.active);
  }
  if (ROLE === 'cashier') S.shiftData = await Backend.request('cashier-shifts.php');
  if (ROLE !== 'owner') S.health = await Backend.request('health.php');
  S.connection = {
    state: S.health?.database === 'connected' ? 'connected' : 'error',
    updatedAt: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  };
}
function showStartupError(error) {
  const message = esc(error.message || 'The app could not load its data.');
  $('#app').innerHTML = `<div class="login"><img class="brand" src="${LOGO}" alt="Lanay Restaurant"><h2>Unable to connect</h2><p class="mut" role="alert">${message}</p><p class="mut">Check Apache, MySQL, and the database configuration, then retry.</p><button class="btn" data-a="retryBoot">Retry connection</button><a class="btn g" href="index.html">Back to roles</a></div>`;
}
async function boot() {
  try {
    const result = await Backend.session();
    if (!result.staff) {
      U = {
        want: ROLE,
        pin: '',
        error: result.error === 'Sign in is required.' ? '' : result.error || '',
      };
      render(1);
      return;
    }
    if (result.staff.role !== ROLE) {
      location.replace(`${result.staff.role}.html`);
      return;
    }
    me = result.staff.role;
    U = {};
    await loadBackendState();
    scr = R[me].nav[0][0];
    render(1);
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(async () => {
      if (document.hidden || $('.mask') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      try {
        await loadBackendState();
        draw();
      } catch (error) {
        setConnectionError(error.message);
        if (error.status === 401) {
          location.replace('index.html');
          return;
        }
        toast(error.message);
      }
    }, 10000);
  } catch (error) {
    showStartupError(error);
  }
}
function draw(anim) {
  const y = $('.page')?.scrollTop || 0;
  document.body.dataset.role = me || ROLE;
  $('#app').innerHTML = me ? shell(anim) : login(anim);
  const pg = $('.page');
  if (pg) pg.scrollTop = y;
  if (anim) {
    $$('.in .rise,.in .stag>*').forEach((e, i) => e.style.setProperty('--i', i % 12));
    $$('[data-n]').forEach(count);
  }
}
const count = (el) => {
  const n = +el.dataset.n,
    p = el.dataset.pre || '',
    t0 = performance.now();
  (function f(t) {
    const k = Math.min(1, (t - t0) / 800);
    el.textContent = p + Math.round(n * k * (2 - k)).toLocaleString('en');
    if (k < 1) requestAnimationFrame(f);
  })(t0);
};
const modal = (h) => {
  shut();
  const d = document.createElement('div');
  d.className = 'mask';
  d.innerHTML = `<div class="mod">${h}</div>`;
  document.body.append(d);
};
const shut = () => $('.mask')?.remove();
const toast = (t) => {
  const d = document.createElement('div');
  d.className = 'toast';
  d.textContent = t;
  document.body.append(d);
  setTimeout(() => d.remove(), 2300);
};

const A_COMMON = {
  go: (k) => {
    if (R[me].nav.some((n) => n[0] == k)) {
      scr = k;
      render(1);
    }
  },
  key: async (k) => {
    if (k == '⌫') U.pin = U.pin.slice(0, -1);
    else if (U.pin.length < 4) U.pin += k;
    if (U.pin.length !== 4) return render();
    U.busy = true;
    U.error = '';
    render();
    try {
      const result = await Backend.login(U.want, U.pin);
      if (result.staff.role !== ROLE) {
        location.replace(`${result.staff.role}.html`);
        return;
      }
      me = result.staff.role;
      U = {};
      await loadBackendState();
      scr = R[me].nav[0][0];
      render(1);
    } catch (error) {
      U.pin = '';
      U.error = error.message;
      U.busy = false;
      render();
    }
  },
  bell: () => {
    const a = alerts();
    const requestMessages = new Set(S.calls.map((call) => `Table ${call.tb}: ${call.w}`));
    const otherAlerts = a.filter((message) => !requestMessages.has(message));
    modal(
      `<h3>Alerts</h3><div class="col" style="margin-top:12px">${otherAlerts.length ? L(otherAlerts, (x) => `<div class="card">${esc(x)}</div>`) : ''}${S.calls.length ? L(S.calls, (call) => `<div class="card row sp"><span>Table ${call.tb}: ${esc(call.w)}</span><button class="btn g" data-a="resolveRequest" data-v="${call.id}">Mark handled</button></div>`) : otherAlerts.length ? '' : '<p class="mut">Nothing needs attention.</p>'}</div>`
    );
  },
  resolveRequest: async (id) => {
    try {
      await Backend.request('service-requests.php', {
        method: 'POST',
        body: { action: 'resolve', requestId: Number(id) },
      });
      await loadBackendState();
      shut();
      render();
      toast('Request marked handled.');
    } catch (error) {
      toast(error.message);
    }
  },
  retrySync: async () => {
    try {
      await loadBackendState(true);
      render();
    } catch (error) {
      setConnectionError(error.message);
      toast(error.message);
    }
  },
  retryOwnerData: async () => {
    try {
      await loadBackendState(true);
      render();
    } catch (error) {
      toast(error.message);
    }
  },
  retryBoot: () => boot(),
  out: async () => {
    try {
      await Backend.logout();
    } catch (error) {
      toast(error.message);
    }
  },
};
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('mask')) return shut();
  const b = e.target.closest('[data-a]');
  if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset.v);
});
document.addEventListener('keydown', (e) => {
  if (!me && U.want && !U.busy) {
    if (/^\d$/.test(e.key)) A.key(e.key);
    if (e.key == 'Backspace') A.key('⌫');
  }
});
