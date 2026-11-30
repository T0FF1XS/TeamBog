const ROLE = 'cashier';
const R = {
  cashier: {
    n: 'Cashier',
    d: 'Bills and payments',
    e: 'wallet',
    nav: [
      ['bills', 'Orders and billing', 'receipt'],
      ['shift', 'Close shift', 'lock'],
    ],
  },
};
const alerts = () => live().filter((o) => o.st === 'served').map((o) => `Order #${o.id} is ready for payment`);
const bill = (o) => {
  const due = sum(o),
    m = U.m || 'Cash';
  return `<div class="card col rise" style="align-self:start"><h3>Bill, Table ${o.tb}</h3>${L(o.it, (item) => `<div class="row sp"><span>${item[1]}× ${esc(M(item[0])?.n || 'Menu item')}</span><span>${P(linePrice(item) * item[1])}</span></div>`)}<div class="row sp"><span class="mut">Subtotal</span><span>${P(due)}</span></div><div class="row sp"><b>Total due</b><b class="big" style="font-size:22px">${P(due)}</b></div>${tabs(
    'meth',
    m,
    ['Cash', 'GCash', 'Card'].map((x) => [x, x])
  )}${m == 'Cash' ? `<input type="number" min="${due}" step="0.01" placeholder="Cash received" value="${U.r || ''}" oninput="U.r=+this.value;$('#chg').textContent=P(Math.max(0,this.value-${due}))"><div class="row">${L([500, 1000, 2000], (n) => `<button class="pill" data-a="quick" data-v="${n}">${n}</button>`)}</div><div class="row sp"><span class="mut">Change due</span><b id="chg">${P(Math.max(0, (U.r || 0) - due))}</b></div>` : `<input maxlength="120" placeholder="Payment reference (optional)" value="${esc(U.reference || '')}" oninput="U.reference=this.value">`}<p class="mut">Discounts are not supported by the connected payment API.</p><button class="btn w" data-a="pay">Process payment</button></div>`;
};
const receipt = (o, payment) =>
  `<div class="col" style="text-align:center"><img class="brand" style="width:96px;height:96px" src="${LOGO}" alt="Lanay Restaurant"><div class="mut">Receipt #${payment.id}, Order #${o.id}, Table ${o.tb}</div><div class="col" style="text-align:left">${L(o.it, (item) => `<div class="row sp"><span>${item[1]}× ${esc(M(item[0])?.n || 'Menu item')}</span><span>${P(linePrice(item) * item[1])}</span></div>`)}</div><div class="row sp"><b>Total</b><b>${P(payment.amount)}</b></div><div class="row sp"><span>${esc(payment.method)}</span><span>${payment.method === 'cash' ? 'Change ' + P(payment.change) : 'Paid'}</span></div><p class="mut">Thank you for dining with us!</p><button class="btn w" onclick="print()">Print receipt</button><button class="btn g w" onclick="shut()">Done</button></div>`;

const V = {
  'cashier.bills': () => {
    const f = U.f || 'all',
      os = live().filter((o) => f == 'all' || (f == 'pay' ? o.st == 'served' : o.st != 'served')),
      o = S.orders.find((x) => x.id == U.pay);
    return `<div class="two ${o ? 'rev' : ''}"><div class="col">${tabs('f', f, [
      ['all', 'All'],
      ['pay', 'Awaiting payment'],
      ['wip', 'In progress'],
    ])}<input class="rise" placeholder="Search order or table" oninput="$$('.rows>*').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(this.value.toLowerCase()))"><div class="col stag rows">${os.length ? L(os, (x) => `<button class="card hov row sp" data-a="sel" data-v="${x.id}" ${x.st == 'served' ? '' : 'disabled style="opacity:.6;cursor:default"'}><div><b>#${x.id}, Table ${x.tb}</b><div class="mut">${lines(x)}</div></div><div style="text-align:right"><b>${P(sum(x))}</b><br>${S.bill.includes(x.tb) ? chip('Asked for bill', 'bad') : x.st == 'served' ? chip('Ready to pay', 'ok') : chip('In progress', 'warn')}</div></button>`) : '<div class="card">No orders.</div>'}</div></div>${o ? bill(o) : empty('receipt', 'Pick an order', 'Only served orders can be paid.')}</div>`;
  },
  'cashier.shift': () => empty('lock', 'Shift closing is not connected', 'The backend does not currently provide shift or cash-drawer records.'),
};
const A = {
  ...A_COMMON,
  f: (v) => {
    U.f = v;
    render();
  },
  sel: (id) => {
    Object.assign(U, { pay: +id, m: 'Cash', r: 0, reference: '' });
    render();
  },
  disc: (v) => {
    U.d = v;
    render();
  },
  meth: (v) => {
    U.m = v;
    render();
  },
  quick: (v) => {
    U.r = +v;
    render();
  },
  pay: async () => {
    const o = S.orders.find((order) => order.id == U.pay);
    if (!o) return toast('That order is no longer available.');
    const method = (U.m || 'Cash').toLowerCase();
    const body = { orderId: o.id, method, reference: U.reference || '' };
    if (method === 'cash') body.amountReceived = String(U.r || 0);
    try {
      const payment = await Backend.request('payments.php', { method: 'POST', body });
      await loadBackendState();
      modal(receipt(o, payment));
      U.pay = 0;
      render();
    } catch (error) {
      toast(error.message);
    }
  },
  shift: () => toast('Shift closing is not connected to the backend yet.'),
};
boot();
