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
const alerts = () => [
  ...live().filter((o) => o.st === 'served').map((o) => `Order #${o.id} is ready for payment`),
  ...S.calls.map((call) => `Table ${call.tb}: ${call.w}`),
];
const bill = (o) => {
  const subtotal = sum(o.it),
    gross = sum(o),
    discount = Number(o.discountAmount || 0),
    due = gross - discount,
    m = U.m || 'Cash';
  return `<div class="card col rise" style="align-self:start"><h3>Bill, ${locationLabel(o)}</h3>${o.deliveryAddress ? `<p class="mut">${esc(o.deliveryAddress)}</p>` : ''}${L(o.it, (item) => `<div class="row sp"><span>${item[1]}× ${esc(item[3] || M(item[0])?.n || 'Menu item')}</span><span>${P(linePrice(item) * item[1])}</span></div>`)}<div class="row sp"><span class="mut">Items subtotal</span><span>${P(subtotal)}</span></div>${o.deliveryFee ? `<div class="row sp"><span class="mut">Delivery fee</span><span>${P(o.deliveryFee)}</span></div>` : ''}${discount ? `<div class="row sp"><span class="mut">Owner discount · ${esc(o.discountReason)}</span><span>−${P(discount)}</span></div>` : ''}<div class="row sp"><b>Total due</b><b class="big" style="font-size:22px">${P(due)}</b></div>${tabs(
    'meth',
    m,
    ['Cash', 'GCash', 'Card'].map((x) => [x, x])
  )}${m == 'Cash' ? `<input type="number" min="${due}" step="0.01" placeholder="Cash received" value="${U.r || ''}" oninput="U.r=+this.value;$('#chg').textContent=P(Math.max(0,this.value-${due}))"><div class="row">${L([500, 1000, 2000], (n) => `<button class="pill" data-a="quick" data-v="${n}">${n}</button>`)}</div><div class="row sp"><span class="mut">Change due</span><b id="chg">${P(Math.max(0, (U.r || 0) - due))}</b></div>` : `<input maxlength="120" placeholder="Payment reference (optional)" value="${esc(U.reference || '')}" oninput="U.reference=this.value">`}<button class="btn w" data-a="pay">Process payment</button></div>`;
};
const receipt = (o, payment) =>
  `<div class="col" style="text-align:center"><img class="brand" style="width:96px;height:96px" src="${LOGO}" alt="Lanay Restaurant"><div class="mut">Receipt #${payment.id}, Order #${o.id}, ${locationLabel(o)}</div>${o.deliveryAddress ? `<div class="mut">${esc(o.deliveryAddress)}</div>` : ''}<div class="col" style="text-align:left">${L(o.it, (item) => `<div class="row sp"><span>${item[1]}× ${esc(item[3] || M(item[0])?.n || 'Menu item')}</span><span>${P(linePrice(item) * item[1])}</span></div>`)}</div>${Number(o.deliveryFee) ? `<div class="row sp"><span>Delivery fee</span><span>${P(o.deliveryFee)}</span></div>` : ''}${Number(o.discountAmount) ? `<div class="row sp"><span>Discount</span><span>−${P(o.discountAmount)}</span></div>` : ''}<div class="row sp"><b>Total</b><b>${P(payment.amount)}</b></div><div class="row sp"><span>${esc(payment.method)}</span><span>${payment.method === 'cash' ? 'Change ' + P(payment.change) : 'Paid'}</span></div><p class="mut">Thank you for dining with us!</p><button class="btn w" onclick="print()">Print receipt</button><button class="btn g w" onclick="shut()">Done</button></div>`;

const V = {
  'cashier.bills': () => {
    const f = U.f || 'all',
      os = live().filter((o) => f == 'all' || (f == 'pay' ? o.st == 'served' : o.st != 'served')),
      o = S.orders.find((x) => x.id == U.pay);
    return `<div class="two ${o ? 'rev' : ''}"><div class="col">${tabs('f', f, [
      ['all', 'All'],
      ['pay', 'Awaiting payment'],
      ['wip', 'In progress'],
    ])}<input class="rise" placeholder="Search order or table" oninput="$$('.rows>*').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(this.value.toLowerCase()))"><div class="col stag rows">${os.length ? L(os, (x) => `<button class="card hov row sp" data-a="sel" data-v="${x.id}" ${x.st == 'served' ? '' : 'disabled style="opacity:.6;cursor:default"'}><div><b>#${x.id}, ${locationLabel(x)}</b><div class="mut">${lines(x)}</div></div><div style="text-align:right"><b>${P(sum(x) - Number(x.discountAmount || 0))}</b><br>${S.bill.includes(x.tb) ? chip('Asked for bill', 'bad') : x.st == 'served' ? chip('Ready to pay', 'ok') : chip('In progress', 'warn')}</div></button>`) : '<div class="card">No orders.</div>'}</div></div>${o ? bill(o) : empty('receipt', 'Pick an order', 'Only served orders can be paid.')}</div>`;
  },
  'cashier.shift': () => {
    const data = S.shiftData || { current: null, shifts: [] };
    const current = data.current;
    return `<section class="card col rise"><h3>${current ? 'Close current shift' : 'Open a shift'}</h3>${current ? `<p class="mut">Started ${esc(current.openedAt)} with ${P(current.openingFloat)} in the drawer. Expected cash includes this cashier's cash payments since opening.</p><label for="shift-counted-cash">Counted cash</label><input id="shift-counted-cash" type="number" min="0" step="0.01"><button class="btn" data-a="closeShift">Reconcile and close shift</button>` : `<p class="mut">Open a shift to record the starting cash float and reconcile it when finished.</p><label for="shift-opening-float">Opening cash float</label><input id="shift-opening-float" type="number" min="0" step="0.01" value="0"><button class="btn" data-a="openShift">Open shift</button>`}</section>
      <section class="card col rise" style="margin-top:14px"><h3>Shift history</h3>${data.shifts?.length ? tbl(['Cashier', 'Opened', 'Opening float', 'Closed', 'Expected', 'Counted', 'Variance'], data.shifts.map((shift) => [esc(shift.staffName), esc(shift.openedAt), P(shift.openingFloat), esc(shift.closedAt || 'Open'), shift.expectedCash === null ? '—' : P(shift.expectedCash), shift.countedCash === null ? '—' : P(shift.countedCash), shift.variance === null ? '—' : P(shift.variance)])) : '<p class="mut">No shifts recorded yet.</p>'}</section>`;
  },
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
  openShift: async () => {
    const openingFloat = $('#shift-opening-float')?.value;
    if (openingFloat === '') return toast('Enter the opening cash float.');
    try {
      await Backend.request('cashier-shifts.php', {
        method: 'POST',
        body: { action: 'open', openingFloat },
      });
      await loadBackendState();
      render();
      toast('Shift opened.');
    } catch (error) {
      toast(error.message);
    }
  },
  closeShift: async () => {
    const countedCash = $('#shift-counted-cash')?.value;
    if (countedCash === '') return toast('Enter the counted cash.');
    try {
      await Backend.request('cashier-shifts.php', {
        method: 'POST',
        body: { action: 'close', countedCash },
      });
      await loadBackendState();
      render();
      toast('Shift reconciled.');
    } catch (error) {
      toast(error.message);
    }
  },
};
boot();
