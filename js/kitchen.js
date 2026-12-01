const ROLE = 'kitchen';
const R = {
  kitchen: {
    n: 'Kitchen',
    d: 'Tickets and timers',
    e: 'flame',
    nav: [
      ['tickets', 'Tickets', 'ticket'],
      ['status', 'Menu status', 'utensils'],
      ['waste', 'Waste log', 'trash-2'],
    ],
  },
};
const alerts = () =>
  live()
    .filter((o) => o.st == 'new')
    .map((o) => `New order #${o.id} for ${locationLabel(o)}`);
const V = {
  'kitchen.tickets': () => {
    const os = live().filter((o) => o.st != 'served'),
      f = U.f || 'all',
      v = os.filter((o) => f == 'all' || o.st == f),
      ct = (k) => os.filter((o) => o.st == k).length;
    const nx = { new: ['Start cooking', 'preparing'], preparing: ['Mark ready', 'ready'] },
      nm = { new: 'New', preparing: 'In kitchen', ready: 'Ready' },
      cl = { new: 'warn', preparing: 'info', ready: 'ok' };
    return (
      tabs('f', f, [
        ['all', 'All (' + os.length + ')'],
        ['new', 'New (' + ct('new') + ')'],
        ['preparing', 'Preparing (' + ct('preparing') + ')'],
        ['ready', 'Ready (' + ct('ready') + ')'],
      ]) +
      (v.length
        ? `<div class="grid stag" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${L(v, (o) => `<div class="card tint col"><div class="row sp"><b>Order #${o.id}</b>${chip(nm[o.st], cl[o.st])}</div><div class="mut">${locationLabel(o)}, ${ago(o.t)} ago</div>${o.deliveryAddress ? `<div class="mut">${esc(o.deliveryAddress)}</div>` : ''}<div class="body">${L(o.it, ([i, q, , name]) => `<div>${q}× ${esc(name || M(i)?.n || 'Menu item')}</div>`)}</div><div class="act">${nx[o.st] ? `<button class="btn" data-a="st" data-v="${o.id}:${nx[o.st][1]}">${nx[o.st][0]}</button>` : '<span class="mut">Waiting for the waiter</span>'}</div></div>`)}</div>`
        : empty('chef-hat', 'No open orders', 'New orders show up here.'))
    );
  },
  'kitchen.status': () =>
    `<p class="mut rise">Menu availability is controlled by an owner.</p><div class="grid stag">${L(MENU, (m) => `<div class="card ${m.on ? '' : 'off'}"><div class="dish c-${esc(m.c)}">${pic(m)}</div><div class="row sp" style="margin-top:10px"><b>${esc(m.n)}</b>${chip(m.on ? 'Available' : 'Unavailable', m.on ? 'ok' : 'bad')}</div></div>`)}</div>`,
  'kitchen.waste': () =>
    empty('recycle', 'Waste logging is not connected', 'The backend does not currently store waste records.'),
};
const A = {
  ...A_COMMON,
  f: (v) => {
    U.f = v;
    render();
  },
  st: async (v) => {
    const [i, s] = v.split(':');
    const action = s === 'preparing' ? 'start' : 'ready';
    try {
      await Backend.request('orders/status.php', {
        method: 'POST',
        body: { orderId: Number(i), action },
      });
      await loadBackendState();
      render();
      toast(`Order #${i} is ${s}`);
    } catch (error) {
      toast(error.message);
    }
  },
  tog: () => toast('Only an owner can change menu availability.'),
  waste: () => toast('Waste logging is not connected to the backend yet.'),
};
boot();
