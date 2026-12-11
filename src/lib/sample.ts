import { daysAgo, uid } from './format';
import type { AppData, CustomerRequest, Medicine, NoteKind, RequestStatus } from './types';

/** Made-up data to try the app on this device. Prices are rough examples, not real price lists. */
export function sampleData(): AppData {
  const at = (days: number, hour: number) => {
    const d = daysAgo(days);
    d.setHours(hour, Math.floor(Math.random() * 60));
    return d.toISOString();
  };
  const m = (name: string, mrp: number | null, buy: number | null, chronic = false, unit = 'strip'): Medicine => ({
    id: uid(),
    name,
    unit,
    mrp,
    buy_price: buy,
    is_chronic: chronic,
    created_at: at(40, 9),
  });

  const meds = {
    dolo: m('Dolo 650', 34, 26),
    pand: m('Pan-D', 199, 150),
    glycomet: m('Glycomet GP 2', 180, 140, true),
    telma: m('Telma 40', 240, 185, true),
    thyronorm: m('Thyronorm 50', 230, 178, true, 'bottle'),
    azithral: m('Azithral 500', 120, 95),
    montair: m('Montair LC', 210, 158),
    shelcal: m('Shelcal 500', 128, 96),
    augmentin: m('Augmentin 625', 224, 182),
    allegra: m('Allegra 120', 230, 176),
    ecosprin: m('Ecosprin 75', 6, 4.5, true),
    rosuvas: m('Rosuvas 10', 260, 190, true),
    benadryl: m('Benadryl syrup', 125, 98, false, 'bottle'),
    volini: m('Volini gel', 175, 135, false, 'tube'),
    januvia: m('Janumet 50/500', 420, null, true),
    zifi: m('Zifi 200', 110, 84),
  };
  const medicines = Object.values(meds);

  const ws = [
    { id: uid(), name: 'Sharma Medical Agencies', phone: '98300 00001', created_at: at(40, 9) },
    { id: uid(), name: 'Gupta Distributors', phone: '98300 00002', created_at: at(40, 9) },
    { id: uid(), name: 'City Pharma Wholesale', phone: null, created_at: at(40, 9) },
  ];

  const daily = [meds.dolo, meds.pand, meds.azithral, meds.shelcal, meds.allegra, meds.benadryl, meds.ecosprin, meds.volini, meds.zifi];
  const sales = [];
  for (let day = 0; day < 30; day++) {
    const count = day === 0 ? 14 : 18 + Math.floor(Math.random() * 12);
    for (let i = 0; i < count; i++) {
      const med = daily[Math.floor(Math.random() * daily.length)];
      const qty = 1 + Math.floor(Math.random() * 3);
      sales.push({
        id: uid(),
        medicine_id: med.id,
        qty,
        amount: qty * (med.mrp ?? 0),
        sold_at: at(day, 9 + Math.floor((i / count) * 11)),
      });
    }
  }

  const req = (med: Medicine, days: number, status: RequestStatus, name: string | null = null, phone: string | null = null): CustomerRequest => ({
    id: uid(),
    medicine_id: med.id,
    qty: 1 + Math.floor(Math.random() * 2),
    customer_name: name,
    customer_phone: phone,
    will_return: status !== 'noted',
    status,
    wholesaler_id: null,
    created_at: at(days, 11),
    updated_at: at(Math.max(0, days - 1), 17),
  });
  const requests: CustomerRequest[] = [
    req(meds.glycomet, 0, 'waiting', 'Ramesh ji', '98765 43210'),
    req(meds.thyronorm, 3, 'waiting', 'Sunita ji', '98123 45678'),
    req(meds.januvia, 1, 'waiting', 'Mr. Bose', null),
    req(meds.montair, 2, 'ordered', 'Anita', '99030 11122'),
    req(meds.telma, 1, 'arrived', 'Prakash', '97480 22233'),
    ...[4, 6, 9, 12, 15, 19, 22, 26].map((d) => req(meds.glycomet, d, 'noted')),
    ...[5, 8, 13, 17, 24].map((d) => req(meds.telma, d, d < 10 ? 'collected' : 'noted')),
    ...[3, 11, 20].map((d) => req(meds.augmentin, d, 'noted')),
    ...[7, 14, 21, 28].map((d) => req(meds.rosuvas, d, 'noted')),
    ...[10, 18].map((d) => req(meds.januvia, d, 'lost')),
    req(meds.montair, 16, 'noted'),
  ];

  const visits = [];
  const notes = [];
  const purchases = [];
  const say: [number, NoteKind, Medicine | null, string | null, string | null][] = [
    [1, 'hot', meds.montair, null, null],
    [2, 'price', meds.augmentin, null, null],
    [3, 'new', null, null, 'New vitamin D3 60K brand with 1+1 scheme'],
    [4, 'rising', meds.allegra, null, null],
    [5, 'category', null, 'Diabetes', null],
    [5, 'category', null, 'BP & heart', null],
    [6, 'hot', meds.glycomet, null, null],
    [8, 'hot', meds.montair, null, null],
    [9, 'short', meds.thyronorm, null, null],
    [10, 'rising', meds.montair, null, null],
    [12, 'category', null, 'Diabetes', null],
    [12, 'category', null, 'Vitamins', null],
    [13, 'hot', meds.dolo, null, null],
    [15, 'short', meds.januvia, null, null],
    [19, 'category', null, 'Gastric & acidity', null],
    [20, 'hot', meds.telma, null, null],
  ];
  for (let d = 1; d <= 20; d++) {
    const w = ws[d % ws.length];
    const v = { id: uid(), wholesaler_id: w.id, visited_at: at(d, 8) };
    visits.push(v);
    const med = daily[d % daily.length];
    purchases.push({
      id: uid(),
      visit_id: v.id,
      wholesaler_id: w.id,
      medicine_id: med.id,
      qty: 10,
      rate: med.buy_price ?? 0,
      purchased_at: v.visited_at,
    });
    for (const [day, kind, mm, category, text] of say) {
      if (day !== d) continue;
      notes.push({
        id: uid(),
        visit_id: v.id,
        wholesaler_id: ws[(d + notes.length) % ws.length].id,
        kind,
        medicine_id: mm?.id ?? null,
        category,
        text,
        created_at: v.visited_at,
      });
    }
  }

  return { medicines, wholesalers: ws, sales, requests, visits, purchases, visit_notes: notes };
}
