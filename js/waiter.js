const ROLE = 'waiter';
const R = {
  waiter: {
    n: 'Waiter',
    d: 'Tables and orders',
    e: 'concierge-bell',
    nav: [
      ['tables', 'Tables', 'layout-grid'],
      ['order', 'Take order', 'clipboard-pen'],
      ['ready', 'Ready to serve', 'concierge-bell'],
    ],
  },
};
const alerts = () => [
  ...S.calls.map((c) => `Table ${c.tb}: ${c.w}`),
  ...live()
    .filter((o) => o.st == 'ready')
    .map((o) => `Table ${o.tb}: order ready to serve`),
];
const V = {
  'waiter.tables': () => {
    const st = TB.map(tstat),
      c = (k) => st.filter((s) => s[0] == k).length;
    return `<div class="grid stag">${L(['Free', 'Ordering', 'Eating', 'Needs bill'], (k) => stat(k, c(k)))}</div><h3>Tables</h3><div class="grid stag">${L(
      TB,
      (n) => {
        const o = live().filter((o) => o.tb == n),
          s = st[n - 1];
        return `<button class="card hov" data-a="tbl" data-v="${n}"><div class="tb"></div><div class="row sp"><b>Table ${n}</b>${chip(s[0], s[1])}</div><div class="mut">${SEATS[n - 1]} seats, ${o.length ? P(o.reduce((a, x) => a + sum(x), 0)) : 'tap to start'}</div></button>`;
      }
    )}</div>`;
  },
  'waiter.order': () => {
    const c = cur(),
      t = sum(c);
    return `<div class="two rev"><div class="col">${browse()}</div><div class="card col rise" style="align-self:start"><h3>Current order</h3><select onchange="U.cur.tb=+this.value"><option value="0">Choose a table</option>${L(
      TB.filter((n) => tstat(n)[0] == 'Free' || n == c.tb),
      (n) => `<option value="${n}" ${n == c.tb ? 'selected' : ''}>Table ${n}</option>`
    )}</select><label class="mut" for="guest-count">Guests</label><input id="guest-count" type="number" min="1" max="99" value="${U.guests || 1}" oninput="U.guests=Number(this.value)">${c.it.length ? L(c.it, ([i, q]) => `<div class="row sp"><span>${ico(M(i).e)} ${esc(M(i).n)}</span><b>${q}×</b></div>`) : '<p class="mut">Tap + to add dishes.</p>'}<div class="row sp"><b>Total</b><b class="big" style="font-size:22px">${P(t)}</b></div><button class="btn w" data-a="place">Place order</button></div></div>`;
  },
  'waiter.ready': () => {
    const v = live().filter((o) => o.st == 'ready');
    return v.length
      ? `<div class="grid stag">${L(v, (o) => `<div class="card tint col"><div class="row sp"><b>Table ${o.tb}</b>${chip('Waiting ' + ago(o.t), 'ok')}</div><div class="body mut">${lines(o)}</div><div class="act"><button class="btn" data-a="st" data-v="${o.id}:served">Mark served</button></div></div>`)}</div>`
      : empty('sparkles', 'All caught up', 'No dishes are waiting to be served.');
  },
};
const A = {
  ...A_COMMON,
  clr: () => {
    S.calls = [];
    shut();
    render();
  },
  cat: (v) => {
    U.cat = v;
    render();
  },
  add: (id) => {
    const it = cur().it,
      x = it.find((x) => x[0] == id);
    x ? x[1]++ : it.push([+id, 1]);
    render();
  },
  sub: (id) => {
    const c = cur(),
      x = c.it.find((x) => x[0] == id);
    if (x && --x[1] < 1) c.it = c.it.filter((y) => y != x);
    render();
  },
  place: async () => {
    const c = cur();
    if (!c.tb) return toast('Choose a table first');
    if (!c.it.length) return toast('Add a dish first');
    const guests = Number(U.guests || 1);
    if (!Number.isInteger(guests) || guests < 1 || guests > 99) return toast('Enter a valid guest count');
    try {
      await Backend.request('orders.php', {
        method: 'POST',
        body: {
          tableNumber: c.tb,
          guestCount: guests,
          note: '',
          items: c.it.map(([itemId, quantity]) => ({ itemId, quantity })),
        },
      });
      c.it = [];
      c.tb = 0;
      U.guests = 1;
      await loadBackendState();
      toast('Order sent to the kitchen');
      render();
    } catch (error) {
      toast(error.message);
    }
  },
  tbl: (n) => {
    n = +n;
    const o = live().filter((o) => o.tb == n);
    if (!o.length) {
      U.cur = { tb: n, it: [] };
      return A.go('order');
    }
    const t = o.reduce((a, x) => a + sum(x), 0);
    modal(
      `<h2>Table ${n}</h2><p class="mut">${o.map(lines).join('; ')}</p><div class="row sp" style="margin:14px 0"><b>Total</b><b>${P(t)}</b></div><p class="mut">Table moves and bill splitting are not supported by the connected backend yet.</p>`
    );
  },
  move: () => toast('Table moves are not supported by the connected backend yet.'),
  st: async (v) => {
    const [i, s] = v.split(':');
    try {
      await Backend.request('orders/status.php', {
        method: 'POST',
        body: { orderId: Number(i), action: s },
      });
      await loadBackendState();
      render();
      toast(`Order #${i} is ${s}`);
    } catch (error) {
      toast(error.message);
    }
  },
};
boot();
