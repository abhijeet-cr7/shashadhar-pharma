import { describe, expect, it } from 'vitest';
import { areaTrends, moneyMissed, searchMedicines, shoppingList } from './calc';
import type { CustomerRequest, Medicine, RequestStatus, VisitNote } from './types';

const T = '2026-12-10T10:00:00.000Z';
const SINCE = Date.parse('2026-11-12T00:00:00.000Z');

const med = (id: string, mrp: number | null, buy: number | null, chronic = false): Medicine => ({
  id,
  name: id,
  unit: 'strip',
  mrp,
  buy_price: buy,
  is_chronic: chronic,
  created_at: T,
});

let n = 0;
const req = (medicineId: string, qty: number, status: RequestStatus = 'waiting', created = T): CustomerRequest => ({
  id: `r${++n}`,
  medicine_id: medicineId,
  qty,
  customer_name: null,
  customer_phone: null,
  will_return: status !== 'noted',
  status,
  wholesaler_id: null,
  created_at: created,
  updated_at: created,
});

describe('moneyMissed', () => {
  it('works out sales lost, profit lost and return per medicine (the Glycomet example)', () => {
    const glycomet = med('Glycomet GP 2', 180, 140, true);
    const requests = Array.from({ length: 12 }, () => req(glycomet.id, 2, 'noted'));
    const { rows, profitLost, salesLost, customers } = moneyMissed(requests, [glycomet], SINCE);

    expect(rows).toHaveLength(1);
    expect(rows[0].asks).toBe(12);
    expect(rows[0].salesLost).toBe(4320);
    expect(rows[0].profitLost).toBe(960);
    expect(rows[0].returnPct).toBeCloseTo(40 / 140);
    expect(rows[0].yearlyProfitLost).toBe(960 * 12);
    expect(rows[0].star).toBe(true);
    expect(profitLost).toBe(960);
    expect(salesLost).toBe(4320);
    expect(customers).toBe(12);
  });

  it('counts collected orders as won back, not lost', () => {
    const m = med('Telma 40', 100, 80);
    const { rows, profitLost, profitWonBack } = moneyMissed(
      [req(m.id, 1, 'collected'), req(m.id, 3, 'lost')],
      [m],
      SINCE,
    );
    expect(rows[0].qtyLost).toBe(3);
    expect(profitLost).toBe(60);
    expect(profitWonBack).toBe(20);
  });

  it('leaves money empty and counts the medicine when a price is missing', () => {
    const m = med('New brand', 50, null);
    const { rows, missingPrice, profitLost } = moneyMissed([req(m.id, 2)], [m], SINCE);
    expect(rows[0].profitLost).toBeNull();
    expect(rows[0].salesLost).toBe(100);
    expect(missingPrice).toBe(1);
    expect(profitLost).toBe(0);
  });

  it('does not star a low-margin medicine that is not long-term', () => {
    const m = med('Cheap', 10, 9.5);
    const { rows } = moneyMissed([1, 2, 3, 4, 5].map(() => req(m.id, 1)), [m], SINCE);
    expect(rows[0].star).toBe(false);
  });

  it('ignores requests older than the period', () => {
    const m = med('Old', 10, 5);
    const { rows } = moneyMissed([req(m.id, 1, 'waiting', '2026-10-01T00:00:00.000Z')], [m], SINCE);
    expect(rows).toHaveLength(0);
  });

  it('puts starred medicines first, then the biggest loss', () => {
    const a = med('A', 100, 50);
    const b = med('B', 1000, 500);
    const requests = [...[1, 2, 3, 4].map(() => req(a.id, 1)), req(b.id, 1)];
    const { rows } = moneyMissed(requests, [a, b], SINCE);
    expect(rows.map((r) => r.medicine.id)).toEqual(['A', 'B']);
  });
});

describe('shoppingList', () => {
  it('groups waiting requests by medicine and skips ordered ones', () => {
    const m = med('Pan-D', 140, 100);
    const list = shoppingList([req(m.id, 1), req(m.id, 2), req(m.id, 5, 'ordered')], [m]);
    expect(list).toHaveLength(1);
    expect(list[0].qty).toBe(3);
    expect(list[0].customers).toBe(2);
  });
});

describe('areaTrends', () => {
  const note = (kind: VisitNote['kind'], wholesaler: string, extra: Partial<VisitNote>): VisitNote => ({
    id: `n${++n}`,
    visit_id: 'v',
    wholesaler_id: wholesaler,
    kind,
    medicine_id: null,
    category: null,
    text: null,
    created_at: T,
    ...extra,
  });

  it('ranks medicines by how many different wholesalers named them and marks stocked ones', () => {
    const a = med('Dolo 650', 30, 20);
    const b = med('Montair LC', 200, 150);
    const notes = [
      note('hot', 'w1', { medicine_id: b.id }),
      note('hot', 'w1', { medicine_id: b.id }),
      note('hot', 'w1', { medicine_id: a.id }),
      note('rising', 'w2', { medicine_id: a.id }),
      note('category', 'w1', { category: 'Diabetes' }),
      note('category', 'w2', { category: 'Diabetes' }),
      note('category', 'w2', { category: 'Skin' }),
      note('new', 'w3', { text: 'New vitamin D brand' }),
    ];
    const sales = [{ id: 's', medicine_id: a.id, qty: 1, amount: 30, sold_at: T }];
    const s = areaTrends(notes, [], [a, b], sales, [], SINCE);

    expect(s.fast.map((f) => [f.label, f.wholesalers, f.stocked, f.rising])).toEqual([
      ['Dolo 650', 2, true, true],
      ['Montair LC', 1, false, false],
    ]);
    expect(s.categories[0]).toEqual({ name: 'Diabetes', mentions: 2 });
    expect(s.launches[0].text).toBe('New vitamin D brand');
  });
});

describe('searchMedicines', () => {
  it('lists names starting with the text before names containing it', () => {
    const list = [med('Pan-D', 1, 1), med('Calpol', 1, 1), med('Pantop 40', 1, 1)];
    expect(searchMedicines(list, 'pa').map((m) => m.name)).toEqual(['Pan-D', 'Pantop 40']);
    expect(searchMedicines(list, 'pol').map((m) => m.name)).toEqual(['Calpol']);
  });
});
