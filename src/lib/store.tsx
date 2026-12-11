import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { db } from './db';
import { daysAgo, nowIso, uid } from './format';
import {
  emptyData,
  type AppData,
  type CustomerRequest,
  type Medicine,
  type NoteKind,
  type RequestStatus,
  type TableName,
  type Tables,
  type Visit,
  type Wholesaler,
} from './types';

const SNAPSHOT_KEY = 'store-counter-snapshot-v1';

export interface NewMedicine {
  name: string;
  unit: string;
  mrp: number | null;
  buy_price: number | null;
  is_chronic: boolean;
}

export interface NewRequest {
  medicineId: string;
  qty: number;
  willReturn: boolean;
  name: string;
  phone: string;
}

/** Everything gathered during one wholesaler visit; saved together when the visit is finished. */
export interface VisitDraft {
  id: string;
  wholesalerId: string;
  startedAt: string;
  /** Answers for the shopping list, by medicine id. */
  items: Record<string, { action: 'bought' | 'deliver' | 'none'; qty: string; rate: string }>;
  extra: { key: string; medicineId: string; qty: string; rate: string }[];
  rates: Record<string, string>;
  shortIds: string[];
  question: { kind: NoteKind; medicineIds: string[]; categories: string[]; text: string };
}

interface Store {
  data: AppData;
  loading: boolean;
  loadError: string | null;
  pending: number;
  syncError: string | null;
  toast: string | null;
  notify(msg: string): void;
  reload(): Promise<void>;
  addMedicine(m: NewMedicine): Medicine;
  updateMedicine(id: string, patch: Partial<Medicine>): void;
  addSale(medicineId: string, qty: number, amount: number): void;
  removeSale(id: string): void;
  addRequest(r: NewRequest): void;
  setRequestStatus(id: string, status: RequestStatus, wholesalerId?: string | null): void;
  /** Delete an entry made by mistake (not the same as "not coming", which counts as lost demand). */
  removeRequest(id: string): void;
  addPurchase(visit: Visit, medicineId: string, qty: number, rate: number): void;
  updatePurchase(id: string, p: { qty: number; rate: number }): void;
  removePurchase(id: string): void;
  removeNote(id: string): void;
  /** Delete a visit with what was bought and noted in it. */
  removeVisit(id: string): void;
  addWholesaler(name: string, phone: string): Wholesaler;
  updateWholesaler(id: string, patch: Partial<Wholesaler>): void;
  finishVisit(d: VisitDraft, toNumber: (v: string) => number | null): void;
  replaceAll(d: AppData): void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sync, setSync] = useState({ pending: db.pendingCount(), error: db.lastError() });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => db.subscribe(() => setSync({ pending: db.pendingCount(), error: db.lastError() })), []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      await db.flush();
      const d60 = { iso: daysAgo(60).toISOString() };
      const d180 = { iso: daysAgo(180).toISOString() };
      const [medicines, wholesalers, sales, requests, visits, purchases, visit_notes] = await Promise.all([
        db.list('medicines'),
        db.list('wholesalers'),
        db.list('sales', { column: 'sold_at', ...d60 }),
        db.list('requests', { column: 'created_at', ...d180 }),
        db.list('visits', { column: 'visited_at', ...d180 }),
        db.list('purchases', { column: 'purchased_at', ...d180 }),
        db.list('visit_notes', { column: 'created_at', ...d60 }),
      ]);
      setData({ medicines, wholesalers, sales, requests, visits, purchases, visit_notes });
      setLoadError(null);
    } catch (e) {
      // No signal: show what this phone saw last time.
      const snap = localStorage.getItem(SNAPSHOT_KEY);
      if (snap) setData({ ...emptyData(), ...(JSON.parse(snap) as AppData) });
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Keep a copy on the phone so the app still opens without internet.
  useEffect(() => {
    if (db.mode === 'cloud' && !loading) localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(data));
  }, [data, loading]);

  const store = useMemo<Store>(() => {
    function insert<T extends TableName>(table: T, rows: Tables[T][]) {
      if (rows.length === 0) return;
      setData((d) => ({ ...d, [table]: [...d[table], ...rows] }));
      db.insert(table, rows);
    }
    function patch<T extends TableName>(table: T, id: string, p: Partial<Tables[T]>) {
      setData((d) => ({ ...d, [table]: (d[table] as Tables[T][]).map((r) => (r.id === id ? { ...r, ...p } : r)) }));
      db.update(table, id, p);
    }

    function setRequestStatus(id: string, status: RequestStatus, wholesalerId?: string | null) {
      const p: Partial<CustomerRequest> = { status, updated_at: nowIso() };
      if (wholesalerId !== undefined) p.wholesaler_id = wholesalerId;
      // Personal details are not kept once the order is closed.
      if (status === 'collected' || status === 'lost') {
        p.customer_phone = null;
        p.customer_name = null;
      }
      patch('requests', id, p);
    }

    return {
      data,
      loading,
      loadError,
      pending: sync.pending,
      syncError: sync.error,
      toast,
      notify,
      reload,

      addMedicine(m) {
        const row: Medicine = { id: uid(), created_at: nowIso(), ...m, name: m.name.trim() };
        insert('medicines', [row]);
        return row;
      },
      updateMedicine: (id, p) => patch('medicines', id, p),

      addSale(medicineId, qty, amount) {
        insert('sales', [{ id: uid(), medicine_id: medicineId, qty, amount, sold_at: nowIso() }]);
      },
      removeSale(id) {
        setData((d) => ({ ...d, sales: d.sales.filter((s) => s.id !== id) }));
        db.remove('sales', id);
      },

      addRequest(r) {
        const now = nowIso();
        const row: CustomerRequest = {
          id: uid(),
          medicine_id: r.medicineId,
          qty: r.qty,
          customer_name: r.willReturn && r.name.trim() ? r.name.trim() : null,
          customer_phone: r.willReturn && r.phone.trim() ? r.phone.trim() : null,
          will_return: r.willReturn,
          status: r.willReturn ? 'waiting' : 'noted',
          wholesaler_id: null,
          created_at: now,
          updated_at: now,
        };
        insert('requests', [row]);
      },
      setRequestStatus,
      removeRequest(id) {
        setData((d) => ({ ...d, requests: d.requests.filter((r) => r.id !== id) }));
        db.remove('requests', id);
      },

      addPurchase(visit, medicineId, qty, rate) {
        insert('purchases', [
          {
            id: uid(),
            visit_id: visit.id,
            wholesaler_id: visit.wholesaler_id,
            medicine_id: medicineId,
            qty,
            rate,
            purchased_at: visit.visited_at,
          },
        ]);
        patch('medicines', medicineId, { buy_price: rate });
      },
      updatePurchase(id, p) {
        const old = data.purchases.find((x) => x.id === id);
        patch('purchases', id, p);
        if (old && old.rate !== p.rate) patch('medicines', old.medicine_id, { buy_price: p.rate });
      },
      removePurchase(id) {
        setData((d) => ({ ...d, purchases: d.purchases.filter((x) => x.id !== id) }));
        db.remove('purchases', id);
      },
      removeNote(id) {
        setData((d) => ({ ...d, visit_notes: d.visit_notes.filter((x) => x.id !== id) }));
        db.remove('visit_notes', id);
      },
      removeVisit(id) {
        // Children first: the database will not delete a visit that still has rows pointing at it.
        const purchases = data.purchases.filter((x) => x.visit_id === id).map((x) => x.id);
        const notes = data.visit_notes.filter((x) => x.visit_id === id).map((x) => x.id);
        setData((d) => ({
          ...d,
          purchases: d.purchases.filter((x) => x.visit_id !== id),
          visit_notes: d.visit_notes.filter((x) => x.visit_id !== id),
          visits: d.visits.filter((v) => v.id !== id),
        }));
        purchases.forEach((x) => db.remove('purchases', x));
        notes.forEach((x) => db.remove('visit_notes', x));
        db.remove('visits', id);
      },

      addWholesaler(name, phone) {
        const row: Wholesaler = { id: uid(), name: name.trim(), phone: phone.trim() || null, created_at: nowIso() };
        insert('wholesalers', [row]);
        return row;
      },
      updateWholesaler: (id, p) => patch('wholesalers', id, p),

      finishVisit(d, toNumber) {
        const now = nowIso();
        const w = d.wholesalerId;
        insert('visits', [{ id: d.id, wholesaler_id: w, visited_at: d.startedAt }]);

        const purchases: Tables['purchases'][] = [];
        const notes: Tables['visit_notes'][] = [];
        const note = (kind: NoteKind, extra: Partial<Tables['visit_notes']>) =>
          notes.push({
            id: uid(),
            visit_id: d.id,
            wholesaler_id: w,
            kind,
            medicine_id: null,
            category: null,
            text: null,
            created_at: now,
            ...extra,
          });
        const buy = (medicineId: string, qtyText: string, rateText: string) => {
          const qty = Math.round(toNumber(qtyText) ?? 0);
          const rate = toNumber(rateText);
          if (qty > 0 && rate != null) {
            purchases.push({
              id: uid(),
              visit_id: d.id,
              wholesaler_id: w,
              medicine_id: medicineId,
              qty,
              rate,
              purchased_at: now,
            });
          }
          if (rate != null) patch('medicines', medicineId, { buy_price: rate });
        };

        const waiting = data.requests.filter((r) => r.status === 'waiting');
        for (const [medicineId, item] of Object.entries(d.items)) {
          const ids = waiting.filter((r) => r.medicine_id === medicineId).map((r) => r.id);
          if (item.action === 'bought') {
            buy(medicineId, item.qty, item.rate);
            ids.forEach((id) => setRequestStatus(id, 'arrived', w));
          } else if (item.action === 'deliver') {
            ids.forEach((id) => setRequestStatus(id, 'ordered', w));
          } else {
            note('short', { medicine_id: medicineId });
          }
        }
        d.extra.forEach((x) => buy(x.medicineId, x.qty, x.rate));
        for (const [medicineId, rateText] of Object.entries(d.rates)) {
          const rate = toNumber(rateText);
          if (rate != null) patch('medicines', medicineId, { buy_price: rate });
        }
        d.shortIds.forEach((id) => note('short', { medicine_id: id }));

        const q = d.question;
        q.medicineIds.forEach((id) => note(q.kind, { medicine_id: id }));
        q.categories.forEach((c) => note('category', { category: c }));
        if (q.text.trim()) note(q.kind, { text: q.text.trim() });

        insert('purchases', purchases);
        insert('visit_notes', notes);
      },

      replaceAll(d) {
        setData(d);
      },
    };
  }, [data, loading, loadError, sync, toast, notify, reload]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
