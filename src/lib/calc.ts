import type { CustomerRequest, Medicine, Purchase, Sale, Visit, VisitNote } from './types';

/** A medicine gets the "Stock this" mark when asked for at least this often in 30 days… */
export const STAR_MIN_ASKS = 4;
/** …and it earns at least this much on what it costs (or customers buy it every month). */
export const STAR_MIN_RETURN = 0.2;

const at = (iso: string) => Date.parse(iso);

export function profitPerUnit(m: Medicine): number | null {
  return m.mrp != null && m.buy_price != null ? m.mrp - m.buy_price : null;
}

export function returnOnCost(m: Medicine): number | null {
  return m.mrp != null && m.buy_price != null && m.buy_price > 0 ? (m.mrp - m.buy_price) / m.buy_price : null;
}

export interface MissedRow {
  medicine: Medicine;
  /** Times customers asked for it. */
  asks: number;
  /** Units asked for and not collected later. */
  qtyLost: number;
  salesLost: number | null;
  profitLost: number | null;
  returnPct: number | null;
  /** Long-term medicines: the customer would have bought it every month. */
  yearlyProfitLost: number | null;
  star: boolean;
}

export interface MissedSummary {
  rows: MissedRow[];
  customers: number;
  profitLost: number;
  salesLost: number;
  profitWonBack: number;
  /** Medicines whose selling or buying price is not known yet. */
  missingPrice: number;
}

/** Money lost on customers who left without their medicine, from `sinceMs` until now (meant for 30 days). */
export function moneyMissed(requests: CustomerRequest[], medicines: Medicine[], sinceMs: number): MissedSummary {
  const byId = new Map(medicines.map((m) => [m.id, m]));
  const groups = new Map<string, CustomerRequest[]>();
  for (const r of requests) {
    if (at(r.created_at) < sinceMs || !byId.has(r.medicine_id)) continue;
    groups.set(r.medicine_id, [...(groups.get(r.medicine_id) ?? []), r]);
  }

  let profitLost = 0;
  let salesLost = 0;
  let profitWonBack = 0;
  let missingPrice = 0;
  const rows: MissedRow[] = [];

  for (const [id, list] of groups) {
    const m = byId.get(id)!;
    const ppu = profitPerUnit(m);
    const qtyLost = list.filter((r) => r.status !== 'collected').reduce((s, r) => s + r.qty, 0);
    const qtyWon = list.filter((r) => r.status === 'collected').reduce((s, r) => s + r.qty, 0);
    const rowSales = m.mrp != null ? qtyLost * m.mrp : null;
    const rowProfit = ppu != null ? qtyLost * ppu : null;
    const ret = returnOnCost(m);

    if (rowSales != null) salesLost += rowSales;
    if (rowProfit != null) profitLost += rowProfit;
    if (ppu != null) profitWonBack += qtyWon * ppu;
    if (ppu == null) missingPrice += 1;

    rows.push({
      medicine: m,
      asks: list.length,
      qtyLost,
      salesLost: rowSales,
      profitLost: rowProfit,
      returnPct: ret,
      yearlyProfitLost: m.is_chronic && rowProfit != null ? rowProfit * 12 : null,
      star: list.length >= STAR_MIN_ASKS && ((ret ?? 0) >= STAR_MIN_RETURN || m.is_chronic),
    });
  }

  rows.sort(
    (a, b) =>
      Number(b.star) - Number(a.star) ||
      (b.yearlyProfitLost ?? b.profitLost ?? -1) - (a.yearlyProfitLost ?? a.profitLost ?? -1) ||
      b.asks - a.asks,
  );

  const customers = rows.reduce((s, r) => s + r.asks, 0);
  return { rows, customers, profitLost, salesLost, profitWonBack, missingPrice };
}

export interface TrendItem {
  key: string;
  label: string;
  medicineId: string | null;
  mentions: number;
  wholesalers: number;
  stocked: boolean;
  rising: boolean;
}

export interface AreaSummary {
  visits: number;
  wholesalers: number;
  fast: TrendItem[];
  short: TrendItem[];
  priceUp: TrendItem[];
  categories: { name: string; mentions: number }[];
  launches: { text: string; at: string; wholesalerId: string }[];
}

/** What wholesalers reported since `sinceMs`, with whether the store keeps each medicine. */
export function areaTrends(
  notes: VisitNote[],
  visits: Visit[],
  medicines: Medicine[],
  sales: Sale[],
  purchases: Purchase[],
  sinceMs: number,
): AreaSummary {
  const names = new Map(medicines.map((m) => [m.id, m.name]));
  const stocked = new Set([...sales.map((s) => s.medicine_id), ...purchases.map((p) => p.medicine_id)]);
  const recent = notes.filter((n) => at(n.created_at) >= sinceMs);

  const group = (kinds: VisitNote['kind'][]): TrendItem[] => {
    const map = new Map<string, TrendItem & { ws: Set<string> }>();
    for (const n of recent) {
      if (!kinds.includes(n.kind)) continue;
      const label = n.medicine_id ? names.get(n.medicine_id) : n.text?.trim();
      if (!label) continue;
      const key = n.medicine_id ?? label.toLowerCase();
      const item = map.get(key) ?? {
        key,
        label,
        medicineId: n.medicine_id,
        mentions: 0,
        wholesalers: 0,
        stocked: n.medicine_id ? stocked.has(n.medicine_id) : false,
        rising: false,
        ws: new Set<string>(),
      };
      item.mentions += 1;
      item.ws.add(n.wholesaler_id);
      item.wholesalers = item.ws.size;
      if (n.kind === 'rising') item.rising = true;
      map.set(key, item);
    }
    return [...map.values()]
      .map(({ ws: _ws, ...rest }) => rest)
      .sort((a, b) => b.wholesalers - a.wholesalers || b.mentions - a.mentions || a.label.localeCompare(b.label));
  };

  const catCount = new Map<string, number>();
  for (const n of recent) {
    if (n.kind === 'category' && n.category) catCount.set(n.category, (catCount.get(n.category) ?? 0) + 1);
  }

  const recentVisits = visits.filter((v) => at(v.visited_at) >= sinceMs);

  return {
    visits: recentVisits.length,
    wholesalers: new Set(recentVisits.map((v) => v.wholesaler_id)).size,
    fast: group(['hot', 'rising']),
    short: group(['short']),
    priceUp: group(['price']),
    categories: [...catCount.entries()]
      .map(([name, mentions]) => ({ name, mentions }))
      .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name)),
    launches: recent
      .filter((n) => n.kind === 'new' && n.text)
      .sort((a, b) => at(b.created_at) - at(a.created_at))
      .map((n) => ({ text: n.text!, at: n.created_at, wholesalerId: n.wholesaler_id })),
  };
}

export interface ShoppingItem {
  medicine: Medicine;
  qty: number;
  customers: number;
  requestIds: string[];
}

/** Medicines customers are still waiting for (not yet ordered), oldest first. */
export function shoppingList(requests: CustomerRequest[], medicines: Medicine[]): ShoppingItem[] {
  const byId = new Map(medicines.map((m) => [m.id, m]));
  const map = new Map<string, ShoppingItem & { first: number }>();
  for (const r of requests) {
    const m = byId.get(r.medicine_id);
    if (r.status !== 'waiting' || !m) continue;
    const item = map.get(m.id) ?? { medicine: m, qty: 0, customers: 0, requestIds: [], first: at(r.created_at) };
    item.qty += r.qty;
    item.customers += 1;
    item.requestIds.push(r.id);
    item.first = Math.min(item.first, at(r.created_at));
    map.set(m.id, item);
  }
  return [...map.values()].sort((a, b) => a.first - b.first).map(({ first: _f, ...rest }) => rest);
}

/** Simple search: names starting with the text first, then names containing it. */
export function searchMedicines(medicines: Medicine[], query: string, limit = 40): Medicine[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...medicines].sort((a, b) => a.name.localeCompare(b.name)).slice(0, limit);
  const starts: Medicine[] = [];
  const contains: Medicine[] = [];
  for (const m of medicines) {
    const n = m.name.toLowerCase();
    if (n.startsWith(q)) starts.push(m);
    else if (n.includes(q)) contains.push(m);
  }
  const byName = (a: Medicine, b: Medicine) => a.name.localeCompare(b.name);
  return [...starts.sort(byName), ...contains.sort(byName)].slice(0, limit);
}
