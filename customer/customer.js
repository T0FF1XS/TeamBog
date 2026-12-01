const $ = (q, e = document) => e.querySelector(q);
const L = (a, f) => a.map(f).join('');
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
const ico = (n, c) => `<svg class="i ${c || ''}"><use href="../icons.svg#i-${n}"/></svg>`;
const P = (n) => '₱' + (+n).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const parseDate = (value) => new Date(String(value).replace(' ', 'T')).getTime();
const chip = (t, c) => `<span class="chip ${c || ''}">${t}</span>`;
const M = (id) => MENU.find((m) => m.id == id);
const sum = (it) => it.reduce((s, [i, q, price]) => s + Number(price ?? M(i)?.p ?? 0) * q, 0);
const pic = (m) => `<svg class="ph" viewBox="0 0 200 120"><use href="../icons.svg#ph"/></svg>` + (m.img ? `<img src="../${esc(IMG_DIR + m.img)}" alt="${esc(m.n)}" onerror="this.remove()">` : '');

const TAB = [
  ['menu', 'Menu', 'utensils'],
  ['order', 'My order', 'shopping-basket'],
  ['help', 'Help', 'hand-helping'],
];
const ST = { new: ['Sent', 'warn'], preparing: ['Preparing', 'info'], ready: ['Ready', 'ok'], served: ['Served', 'ok'] };
const tableToken = new URLSearchParams(location.search).get('token') || '';
const trackingStorageKey = `lanay.customer.orders.${tableToken}`;
let U = { tb: 0, seats: 1, scr: 'menu', cart: [], cat: 'Must try', q: '', sl: 0, hold: 0, fn: '', ft: '', rate: 0, land: 1, guests: 1, requests: [] };

const CATI = {
  'Must try': 'flame',
  All: 'layout-grid',
  Unlimited: 'sparkles',
  Ramen: 'soup',
  Korean: 'cooking-pot',
  Maki: 'sushi',
  Sushi: 'sushi',
  Platters: 'sushi',
  Meals: 'drumstick',
  Starters: 'croissant',
  Sides: 'shrimp',
  Bento: 'package',
  Filipino: 'chef-hat',
};
const STI = ['receipt', 'chef-hat', 'concierge-bell', 'utensils'];
const cn = () => U.cart.reduce((a, x) => a + x[1], 0);

const landing = () =>
  `<div class="land"><div class="login in"><div class="lg rise"><img class="brand" src="${LOGO}" alt="Lanay Restaurant"><i class="ring"></i><i class="ring r2"></i></div><p class="mut rise">Welcome to</p><div class="script big rise">Lanay Restaurant</div><div class="rise">${chip('Table ' + U.tb, 'tb-chip')}</div><h2 class="rise">Ready to order?</h2><p class="mut rise">Browse the menu, tap what you like, and we will bring it fresh to your table.</p><button class="btn go ping rise" data-a="start">${ico('utensils')} View the menu</button></div></div>`;

const mine = () => S.orders.filter((o) => o.tb == U.tb && o.st != 'paid' && o.st != 'cancelled');
const qn = (id) => (U.cart.find((x) => x[0] == id) || [0, 0])[1];

const ctl = (m) =>
  !m.on
    ? chip('Sold out', 'bad')
    : qn(m.id)
      ? `<div class="qty"><button data-a="sub" data-v="${m.id}">−</button><b>${qn(m.id)}</b><button class="p" data-a="add" data-v="${m.id}">+</button></div>`
      : `<button class="add" data-a="add" data-v="${m.id}">+ Add</button>`;

const dish = (m, tag) =>
  `<div class="card dish-row ${m.on ? '' : 'off'}"><div class="dish c-${esc(m.c).replace(/[^a-z0-9_-]/gi, '')}">${pic(m)}${m.t && tag ? `<span class="tag">${ico('flame')}</span>` : ''}</div><div class="info-col"><b class="nm">${esc(m.n)}</b>${tag ? `<small class="mut cn">${esc(m.c)}</small>` : ''}${m.d ? `<small class="mut ds ${m.d.length > 70 ? 'more' : ''}" data-a="more">${esc(m.d)}</small>` : ''}<div class="row sp push"><b class="pr">${P(m.p).replace('.00', '')}</b>${ctl(m)}</div></div></div>`;

const sec = (t) => `<h3 class="sec">${esc(t)}</h3>`;

const find = () => list() || `<div class="empty-note">Nothing here right now</div>`;

const list = () => {
  const q = U.q.trim().toLowerCase();
  if (q) {
    const r = MENU.filter((m) => (m.n + ' ' + (m.d || '') + ' ' + m.c).toLowerCase().includes(q));
    return r.length ? sec(r.length + (r.length == 1 ? ' result' : ' results')) + L(r, (m) => dish(m, 1)) : `<div class="empty-note">Nothing matches "${esc(q)}"</div>`;
  }
  if (U.cat == 'Must try') return L(MENU.filter((m) => m.t), (m) => dish(m, 1));
  if (U.cat == 'All') return L(CATS, (c) => sec(c) + L(MENU.filter((m) => m.c == c), (m) => dish(m)));
  return L(MENU.filter((m) => m.c == U.cat), (m) => dish(m));
};

const FEAT = ['Unlimited Maki, Ramen & Tempura', 'Torch Salmon Roll', 'Baked Sushi Regular', 'Tantanmen', 'Chef Special Bento', 'Beef Kare-Kare'];
const LINE = { Unlimited: 'Eat all you want', Maki: 'Fresh rolled', Sushi: 'Oven baked', Ramen: 'Hot and slurpy', Bento: 'A whole meal in a box', Filipino: 'Home cooked favorite' };

const slides = () => {
  const items = FEAT.map((n) => MENU.find((m) => m.n == n && m.on)).filter(Boolean);
  const first = `<div class="slide sl-red"><img class="sl-logo" src="${LOGO}" alt="Lanay Restaurant"><div class="sl-tx wl">${chip('Table ' + U.tb)}<div class="script">Welcome to Lanay</div><p>Pick your dishes and we will bring them fresh to your table.</p></div></div>`;
  const rest = L(items, (m) => `<div class="slide sl-${esc(m.c).replace(/[^a-z0-9_-]/gi, '')}"><div class="dish sl-pic c-${esc(m.c).replace(/[^a-z0-9_-]/gi, '')}">${pic(m)}</div><div class="sl-tx"><small>${esc(LINE[m.c] || 'Chef pick')}</small><b>${esc(m.n)}</b><div class="row sl-ft"><b>${P(m.p).replace('.00', '')}</b><button class="add" data-a="add" data-v="${m.id}">+ Add</button></div></div></div>`);
  const n = items.length + 1;
  return `<div class="hero rise"><div class="slides">${first + rest}</div><div class="dots-s">${L([...Array(n).keys()], (i) => `<button class="${i == U.sl ? 'on' : ''}" data-a="slide" data-v="${i}" aria-label="Slide ${i + 1}"></button>`)}</div></div>`;
};

const V = {
  menu: () => {
    const n = cn(),
      q = U.q.trim();
    return (
      slides() +
      `<div class="mbar rise"><input class="search" type="search" value="${esc(U.q)}" placeholder="Search dishes" data-in="q"><div class="row cats">${L(['Must try', ...CATS, 'All'], (c) => `<button class="pill ${!q && U.cat == c ? 'on' : ''}" data-a="cat" data-v="${esc(c)}">${ico(CATI[c] || 'utensils')} ${esc(c)}</button>`)}</div></div>` +
      `<div class="grid stag menu">${find()}</div>` +
      (n ? `<button class="cartbar" data-a="go" data-v="order"><b class="n">${n}</b><span>View my order</span><b>${P(sum(U.cart))}</b></button>` : '')
    );
  },
  order: () => {
    const os = mine(),
      k = ['new', 'preparing', 'ready', 'served'];
    if (!U.cart.length && !os.length)
      return `<div class="card rise" style="text-align:center;padding:48px"><div class="eic">${ico('shopping-basket')}</div><b>Nothing ordered yet</b><p class="mut">Pick your dishes from the menu.</p><button class="btn" data-a="go" data-v="menu">Open the menu</button></div>`;
    return (
      (U.cart.length
        ? `<div class="card col rise"><h3>Your new order</h3>${L(U.cart, ([i, q]) => `<div class="row sp"><span>${ico(M(i).e)} ${esc(M(i).n)}</span><div class="qty"><button data-a="sub" data-v="${i}">−</button><b>${q}</b><button class="p" data-a="add" data-v="${i}">+</button></div></div>`)}<div class="row sp"><b>Total</b><b class="big" style="font-size:22px">${P(sum(U.cart))}</b></div><label class="mut" for="guest-count">Guests (up to ${U.seats})</label><input id="guest-count" type="number" min="1" max="${U.seats}" value="${U.guests}" oninput="U.guests=Number(this.value)"><button class="btn w" data-a="place" ${U.placing ? 'disabled' : ''}>${ico('chef-hat')} ${U.placing ? 'Sending order...' : 'Send to the kitchen'}</button></div>`
        : '') +
      L(os, (o) => `<div class="card tint col rise"><div class="row sp"><b>Order #${o.id}</b>${chip(ST[o.st]?.[0] || esc(o.st), ST[o.st]?.[1])}</div><div class="row">${L(['Sent', 'Preparing', 'Ready', 'Served'], (x, i) => `<div class="step ${i <= k.indexOf(o.st) ? 'on' : ''}"><i>${ico(STI[i])}</i>${x}</div>`)}</div><div class="mut">${o.it.map(([i, q, , name]) => q + '× ' + esc(name || M(i)?.n || 'Menu item')).join(', ')}</div><b>${P(sum(o.it))}</b></div>`) +
      (os.length ? `<div class="row sp rise order-total"><b>Table total</b><b class="big" style="font-size:22px">${P(os.reduce((a, o) => a + sum(o.it), 0))}</b></div>` : '') +
      (S.set.vat ? `<p class="mut">Prices include VAT.</p>` : '')
    );
  },
  help: () =>
    `<div class="card col rise"><h3>Need something?</h3><p class="mut">Your request will appear on the staff stations for Table ${U.tb}.</p>${L([['bill', 'Request the bill', 'receipt'], ['waiter', 'Call a waiter', 'concierge-bell']], ([type, label, icon]) => {
      const request = U.requests.find((item) => item.type === type && item.status === 'pending');
      return `<button class="btn w" style="margin-top:8px" data-a="serviceRequest" data-v="${type}" ${request ? 'disabled' : ''}>${ico(icon)} ${request ? `${label} sent` : label}</button>`;
    })}<p class="mut" aria-live="polite">${U.requests.some((item) => item.status === 'pending') ? 'Staff have been notified.' : U.requests.some((item) => item.status === 'resolved') ? 'Staff marked your last request handled.' : ''}</p></div><div class="card col rise"><h3>Feedback</h3>${U.feedbackSent ? '<p class="mut" role="status">Thank you. Your feedback was submitted anonymously.</p>' : `<p class="mut">Rate your experience. Your response is anonymous.</p><label for="feedback-rating">Rating</label><select id="feedback-rating" onchange="U.feedbackRating=Number(this.value)"><option value="">Choose a rating</option>${L([5, 4, 3, 2, 1], (rating) => `<option value="${rating}" ${Number(U.feedbackRating) === rating ? 'selected' : ''}>${rating} star${rating === 1 ? '' : 's'}</option>`)}</select><label for="feedback-comment">Optional comment</label><textarea id="feedback-comment" maxlength="500" oninput="U.feedbackComment=this.value">${esc(U.feedbackComment || '')}</textarea><button class="btn w" data-a="submitFeedback">Send feedback</button>`}</div>`,
};

const draw = (anim) => {
  U.cart = U.cart.filter(([i]) => M(i));
  document.body.dataset.role = 'customer';
  const logo = `<img class="brand rise" src="${LOGO}" alt="Lanay Restaurant">`,
    box = (x) => `<div class="login ${anim ? 'in' : ''}">${logo}${x}</div>`,
    y = $('.page')?.scrollTop || 0;
  $('#app').innerHTML = !S.set.qr
    ? box('<h2 class="rise">Ordering from your phone is off</h2><p class="mut rise">Please call a waiter and we will take your order.</p>')
    : !U.tb
      ? box('<h2 class="rise">Welcome</h2><p class="mut rise">Please scan the QR code on your table to order.</p>')
      : U.land
        ? landing()
        : `<div class="shell cust"><header class="top"><img class="logo-s" src="${LOGO}" alt=""><h1>${TAB.find((t) => t[0] == U.scr)[1]}</h1>${chip('Table ' + U.tb, 'tb-chip')}</header><div class="page ${anim ? 'in' : ''}">${V[U.scr]()}</div><nav class="tabs">${L(TAB, ([k, l, i]) => `<button class="nav ${k == U.scr ? 'on' : ''}" data-a="go" data-v="${k}"><b>${ico(i)}${k == 'order' && cn() ? `<em class="bdg">${cn()}</em>` : ''}</b><span>${l}</span></button>`)}</nav></div>`;
  if ($('.page')) $('.page').scrollTop = y;
  if ($('.slides')) $('.slides').scrollLeft = U.sl * $('.slides').clientWidth;
  $('.cats .pill.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (anim) document.querySelectorAll('.in .rise,.in .stag>*').forEach((e, i) => e.style.setProperty('--i', i % 12));
};
const render = (anim) => {
  draw(anim);
};
const toast = (t) => {
  const d = document.createElement('div');
  d.className = 'toast';
  d.textContent = t;
  document.body.append(d);
  setTimeout(() => d.remove(), 2300);
};

const A = {
  start: () => {
    if ($('.wipe')) return;
    const w = document.createElement('div');
    w.className = 'wipe';
    w.innerHTML = `<img src="${LOGO}" alt="">`;
    document.body.append(w);
    setTimeout(() => ((U.land = 0), render(1)), 550);
    setTimeout(() => w.remove(), 1100);
  },
  go: (k) => ((U.scr = k), render(1)),
  cat: (c) => ((U.cat = c), (U.q = ''), render(), ($('.page').scrollTop = 0)),
  slide: (i) => {
    const s = $('.slides');
    U.hold = Date.now() + 9000;
    if (s) s.scrollTo({ left: i * s.clientWidth, behavior: 'smooth' });
  },
  more: (v, b) => b.classList.toggle('open'),
  add: (id) => {
    if (U.placing) return;
    if (!M(id)?.on) return toast('This dish is currently unavailable.');
    const x = U.cart.find((x) => x[0] == id);
    x ? x[1]++ : U.cart.push([+id, 1]);
    render();
  },
  sub: (id) => {
    if (U.placing) return;
    const x = U.cart.find((x) => x[0] == id);
    if (x && --x[1] < 1) U.cart = U.cart.filter((y) => y != x);
    render();
  },
  place: async () => {
    if (U.placing) return;
    if (U.cart.some(([i]) => !M(i)?.on)) return toast('A dish just sold out, please remove it');
    const guests = Number(U.guests || 1);
    if (!Number.isInteger(guests) || guests < 1 || guests > U.seats) return toast('Enter a valid guest count.');
    let orderSaved = false;
    U.placing = true;
    render();
    try {
      const result = await Backend.request('orders.php', {
        method: 'POST',
        body: {
          tableToken,
          guestCount: guests,
          note: '',
          items: U.cart.map(([itemId, quantity]) => ({ itemId, quantity })),
        },
      });
      orderSaved = true;
      const tracking = readTracking();
      tracking.push({ orderId: Number(result.id), token: result.trackingToken });
      sessionStorage.setItem(trackingStorageKey, JSON.stringify(tracking));
      U.cart = [];
      U.guests = 1;
      U.placing = false;
      await refreshCustomerOrders();
      toast('Order sent to the kitchen');
      render();
    } catch (error) {
      U.placing = false;
      render();
      toast(orderSaved
        ? 'Order was sent, but tracking could not refresh. Please retry sync; do not send it again.'
        : error.message);
    }
  },
  serviceRequest: async (type) => {
    try {
      await Backend.request('service-requests.php', {
        method: 'POST',
        body: { tableToken, type },
      });
      await refreshCustomerRequests();
      toast(type === 'bill' ? 'Staff have been notified that you need the bill.' : 'A waiter has been notified.');
      render();
    } catch (error) {
      toast(error.message);
    }
  },
  submitFeedback: async () => {
    const rating = Number(U.feedbackRating || $('#feedback-rating')?.value);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return toast('Choose a rating from 1 to 5.');
    try {
      await Backend.request('customer-feedback.php', {
        method: 'POST',
        body: {
          tableToken,
          rating,
          comment: U.feedbackComment || '',
        },
      });
      U.feedbackSent = true;
      render();
      toast('Thank you for your feedback.');
    } catch (error) {
      toast(error.message);
    }
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('input', (e) => {
  const k = e.target.dataset.in;
  if (k == 'fn' || k == 'ft') return void (U[k] = e.target.value);
  if (k != 'q') return;
  U.q = e.target.value;
  $('.menu').innerHTML = find();
  document.querySelectorAll('.cats .pill').forEach((p) => p.classList.toggle('on', !U.q.trim() && p.dataset.v == U.cat));
  $('.page').scrollTop = 0;
});
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.slides')) U.hold = Date.now() + 9000;
});
document.addEventListener(
  'scroll',
  (e) => {
    const s = e.target;
    if (!s.classList || !s.classList.contains('slides')) return;
    U.sl = Math.round(s.scrollLeft / s.clientWidth);
    document.querySelectorAll('.dots-s button').forEach((d, i) => d.classList.toggle('on', i == U.sl));
  },
  true
);
setInterval(() => {
  const s = $('.slides');
  if (!s || U.land || document.hidden || Date.now() < U.hold) return;
  s.scrollTo({ left: ((U.sl + 1) % s.children.length) * s.clientWidth, behavior: 'smooth' });
}, 4500);
function customerMenuRecord(item) {
  return {
    id: Number(item.id),
    categoryId: Number(item.categoryId),
    n: item.name,
    p: Number(item.price),
    c: item.category,
    e: CATI[item.category] || 'utensils',
    d: '',
    on: item.available ? 1 : 0,
    recipeConfigured: Boolean(item.recipeConfigured),
    t: 0,
  };
}
function readTracking() {
  const saved = JSON.parse(sessionStorage.getItem(trackingStorageKey) || '[]');
  if (!Array.isArray(saved)) throw new Error('Saved order tracking data is invalid.');
  return saved.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      Number.isInteger(Number(item.orderId)) &&
      /^[a-f0-9]{64}$/.test(item.token || '')
  );
}
function customerMenuItem(name, price) {
  let item = MENU.find((candidate) => candidate.n === name);
  if (!item) {
    item = { id: 0, n: name, p: Number(price), c: 'Other', e: 'utensils', on: 0 };
  }
  return item;
}
async function refreshCustomerOrders() {
  const tracked = readTracking();
  const results = await Promise.all(
    tracked.map(({ orderId, token }) =>
      Backend.request(
        `customer-order-status.php?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`
      )
    )
  );
  S.orders = results.map((order) => ({
    id: Number(order.id),
    tb: Number(order.tableNumber),
    st: order.status,
    t: parseDate(order.createdAt),
    it: order.items.map((line) => {
      const item = customerMenuItem(line.name, line.price);
      return [item.id, Number(line.quantity), Number(line.price), line.name];
    }),
  }));
}
async function refreshCustomerRequests() {
  const result = await Backend.request(
    `service-requests.php?token=${encodeURIComponent(tableToken)}`
  );
  U.requests = result.requests.map((request) => ({
    type: request.request_type,
    status: request.status,
  }));
}
async function initializeCustomerPage() {
  if (!tableToken) {
    U.tb = 0;
    render(1);
    return;
  }
  try {
    const result = await Backend.request(
      `customer-order.php?token=${encodeURIComponent(tableToken)}`
    );
    U.tb = Number(result.tableNumber);
    U.seats = Number(result.seats);
    const items = result.items.map(customerMenuRecord);
    MENU.splice(0, MENU.length, ...items);
    CATS.splice(0, CATS.length, ...new Set(items.map((item) => item.c)));
    S.set.qr = 1;
    await refreshCustomerOrders();
    await refreshCustomerRequests();
    render(1);
    setInterval(async () => {
      if (document.hidden) return;
      try {
        await refreshCustomerOrders();
        await refreshCustomerRequests();
        if (!/INPUT|TEXTAREA/.test(document.activeElement.tagName)) draw();
      } catch (error) {
        toast(error.message);
      }
    }, 10000);
  } catch (error) {
    $('#app').innerHTML = `<div class="login"><img class="brand" src="${LOGO}" alt="Lanay Restaurant"><h2>Unable to load this table</h2><p class="mut">${esc(error.message)}</p><p class="mut">Ask staff for a current table QR code.</p></div>`;
  }
}
initializeCustomerPage();
