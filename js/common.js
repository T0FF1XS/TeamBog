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
  const items = Array.isArray(order) ? order : order.it;
  return items.reduce((total, item) => total + linePrice(item) * item[1], 0);
};
const lines = (o) => o.it.map(([i, q]) => q + '× ' + esc(M(i)?.n || 'Menu item')).join(', ');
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
  return `<div class="shell"><aside class="side"><img class="brand-s" src="${LOGO}" alt="Lanay Restaurant">${nav}<button class="nav" style="margin-top:auto" data-a="out"><b>${ico('log-out')}</b><span>Sign out</span></button></aside><main class="main"><header class="top"><img class="brand-t" src="${LOGO}" alt=""><h1>${r.nav.find((n) => n[0] == scr)[1]}</h1>${chip(r.n)}<button class="btn g ${al ? 'ping' : ''}" data-a="bell">${ico('bell')} ${al || ''}</button></header>${page}</main></div>`;
};
const login = (anim) => {
  const r = R[ROLE];
  return `<div class="login ${anim ? 'in' : ''}"><img class="brand rise" src="${LOGO}" alt="Lanay Restaurant"><h2 class="rise">${r.n}</h2><p class="mut rise">Enter your 4-digit PIN.</p><div class="row dots rise">${L([0, 1, 2, 3], (i) => `<i class="${i < U.pin.length ? 'f' : ''}"></i>`)}</div><div class="pad rise">${L(['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'], (k) => (k ? `<button data-a="key" data-v="${k}" ${U.busy ? 'disabled' : ''}>${k}</button>` : '<span></span>'))}</div>${U.error ? `<p class="mut" role="alert">${esc(U.error)}</p>` : ''}<a class="btn g" href="index.html">Back to roles</a></div>`;
};
let me = null,
  scr = '',
  U = {};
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
    portionsLeft: item.portionsLeft,
  };
}
function menuLine(name, price) {
  let item = MENU.find((candidate) => candidate.n === name);
  if (!item) {
    const id = Math.max(0, ...MENU.map((candidate) => candidate.id)) + 1;
    item = { id, n: name, p: Number(price), c: 'Other', e: 'utensils', on: 0 };
    MENU.push(item);
  }
  return item;
}
async function loadBackendState() {
  const [menuResult, orderResult] = await Promise.all([
    Backend.request('menu.php'),
    Backend.request('orders.php'),
  ]);
  const menu = menuResult.items.map(menuRecord);
  MENU.splice(0, MENU.length, ...menu);
  CATS.splice(0, CATS.length, ...new Set(menu.map((item) => item.c)));
  S.orders = orderResult.orders.map((order) => ({
    id: Number(order.id),
    tb: Number(order.tableNumber),
    guests: Number(order.guests),
    st: order.status,
    t: parseDate(order.created_at),
    total: Number(order.total),
    it: order.items.map((line) => {
      const item = menuLine(line.name, line.price);
      return [item.id, Number(line.quantity), Number(line.price)];
    }),
  }));
  S.bill = [];
  S.calls = [];

  if (['waiter', 'cashier', 'owner'].includes(ROLE)) {
    const { tables } = await Backend.request('tables.php');
    TB.splice(0, TB.length, ...tables.map((table) => table.number));
    SEATS.splice(0, SEATS.length, ...tables.map((table) => table.seats));
  }

  if (ROLE === 'owner') {
    const [inventory, staff, qr] = await Promise.all([
      Backend.request('inventory.php'),
      Backend.request('staff.php'),
      Backend.request('table-qr.php'),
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
    T.staff = staff.staff.map((account) => [
      account.name,
      account.role,
      account.active,
      account.id,
    ]);
    S.qrTables = qr.tables;
  }
}
function showStartupError(error) {
  const message = esc(error.message || 'The app could not load its data.');
  $('#app').innerHTML = `<div class="login"><img class="brand" src="${LOGO}" alt="Lanay Restaurant"><h2>Unable to connect</h2><p class="mut">${message}</p><p class="mut">Check Apache, MySQL, and the database configuration, then reload.</p><a class="btn g" href="index.html">Back to roles</a></div>`;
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
    setInterval(async () => {
      if (document.hidden || $('.mask') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      try {
        await loadBackendState();
        draw();
      } catch (error) {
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
    modal(
      `<h3>Alerts</h3><div class="col" style="margin-top:12px">${a.length ? L(a, (x) => `<div class="card">${x}</div>`) : '<p class="mut">Nothing needs attention.</p>'}${me == 'waiter' && S.calls.length ? '<button class="btn g" data-a="clr">Clear table calls</button>' : ''}</div>`
    );
  },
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
