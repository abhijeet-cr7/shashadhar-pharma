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
  /** When the toast appeared (ms), to tell whether it belongs to the latest undo step. */
  toastAt: number;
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
  /** Delete a wholesaler with their visits; orders that named them keep going without the name. */
  removeWholesaler(id: string): void;
  finishVisit(d: VisitDraft, toNumber: (v: string) => number | null): void;
  replaceAll(d: AppData): void;
  /** What the undo / redo buttons would do next, or null when there is nothing. */
  undoLabel: string | null;
  /** When the latest undo step was made (ms). */
  undoAt: number | null;
  redoLabel: string | null;
  undo(): void;
  redo(): void;
  /** Make everything the current tap changes one undo step with this name. */
  group(label: string): void;
}

type Row = { id: string } & Record<string, unknown>;

/** One basic change to the data, with what is needed to reverse it. */
type Change =
  | { kind: 'insert'; table: TableName; rows: Row[] }
  | { kind: 'patch'; table: TableName; id: string; before: Record<string, unknown> | null; after: Record<string, unknown> }
  | { kind: 'remove'; table: TableName; row: Row };

/** Everything one tap did (a sale, a finished visit…), undone or redone together. */
interface HistoryEntry {
  label: string;
  at: number;
  changes: Change[];
}

const HISTORY_LIMIT = 30;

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
  const [toastAt, setToastAt] = useState(0);
  const toastTimer = useRef<number | undefined>(undefined);
  const [history, setHistory] = useState<{ undo: HistoryEntry[]; redo: HistoryEntry[] }>({ undo: [], redo: [] });
  /** The entry being filled by the current tap; closed at the end of it. */
  const openEntry = useRef<HistoryEntry | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setToastAt(Date.now());
    window.clearTimeout(toastTimer.current);
    // Long enough to reach the Undo button inside it.
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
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
    const rowsOf = (table: TableName) => data[table] as unknown as Row[];
    const medName = (id: string) => data.medicines.find((m) => m.id === id)?.name ?? 'medicine';

    // ---- raw changes: screen + database, nothing recorded ----
    function rawInsert(table: TableName, rows: Row[]) {
      if (rows.length === 0) return;
      setData((d) => {
        const ids = new Set(rows.map((r) => r.id));
        const kept = (d[table] as unknown as Row[]).filter((r) => !ids.has(r.id));
        return { ...d, [table]: [...kept, ...rows] };
      });
      db.insert(table, rows as never);
    }
    function rawPatch(table: TableName, id: string, p: Record<string, unknown>) {
      setData((d) => ({ ...d, [table]: (d[table] as unknown as Row[]).map((r) => (r.id === id ? { ...r, ...p } : r)) }));
      db.update(table, id, p as never);
    }
    function rawRemove(table: TableName, id: string) {
      setData((d) => ({ ...d, [table]: (d[table] as unknown as Row[]).filter((r) => r.id !== id) }));
      db.remove(table, id);
    }

    // ---- recorded changes ----
    /**
     * Start (or join) the history entry for this tap. Everything changed until the tap's code
     * finishes becomes one undo step, e.g. a sale that also sets the medicine's price.
     */
    function begin(label: string) {
      if (openEntry.current) return;
      const entry: HistoryEntry = { label, at: Date.now(), changes: [] };
      openEntry.current = entry;
      queueMicrotask(() => {
        openEntry.current = null;
        if (entry.changes.length > 0)
          setHistory((h) => ({ undo: [...h.undo, entry].slice(-HISTORY_LIMIT), redo: [] }));
      });
    }
    const record = (c: Change) => openEntry.current?.changes.push(c);

    function insert<T extends TableName>(table: T, rows: Tables[T][]) {
      if (rows.length === 0) return;
      const copy = rows.map((r) => ({ ...r })) as unknown as Row[];
      rawInsert(table, copy);
      record({ kind: 'insert', table, rows: copy });
    }
    function patch<T extends TableName>(table: T, id: string, p: Partial<Tables[T]>) {
      const after = { ...p } as Record<string, unknown>;
      const row = rowsOf(table).find((r) => r.id === id);
      // A row added in this same tap has no "before": undoing the tap removes it anyway.
      const before = row ? Object.fromEntries(Object.keys(after).map((k) => [k, row[k] ?? null])) : null;
      rawPatch(table, id, after);
      record({ kind: 'patch', table, id, before, after });
    }
    function remove(table: TableName, id: string) {
      const row = rowsOf(table).find((r) => r.id === id);
      rawRemove(table, id);
      if (row) record({ kind: 'remove', table, row: { ...row } });
    }

    function undoEntry(e: HistoryEntry) {
      // Reverse order, so linked rows come back parent first and go away child first.
      for (const c of [...e.changes].reverse()) {
        if (c.kind === 'insert') [...c.rows].reverse().forEach((r) => rawRemove(c.table, r.id));
        else if (c.kind === 'patch') {
          if (c.before) rawPatch(c.table, c.id, c.before);
        } else rawInsert(c.table, [c.row]);
      }
    }
    function redoEntry(e: HistoryEntry) {
      for (const c of e.changes) {
        if (c.kind === 'insert') rawInsert(c.table, c.rows);
        else if (c.kind === 'patch') rawPatch(c.table, c.id, c.after);
        else rawRemove(c.table, c.row.id);
      }
    }

    function setRequestStatus(id: string, status: RequestStatus, wholesalerId?: string | null) {
      const r = data.requests.find((x) => x.id === id);
      const word: Partial<Record<RequestStatus, string>> = { lost: 'not coming', called: 'called', stocked: 'now in stock' };
      begin(`${r ? medName(r.medicine_id) : 'Order'}: ${word[status] ?? status}`);
      const p: Partial<CustomerRequest> = { status, updated_at: nowIso() };
      if (wholesalerId !== undefined) p.wholesaler_id = wholesalerId;
      // Personal details are not kept once the order is closed.
      if (status === 'collected' || status === 'lost') {
        p.customer_phone = null;
        p.customer_name = null;
      }
      patch('requests', id, p);
    }

    const undoTop = history.undo[history.undo.length - 1];
    const redoTop = history.redo[history.redo.length - 1];

    return {
      data,
      loading,
      loadError,
      pending: sync.pending,
      syncError: sync.error,
      toast,
      toastAt,
      notify,
      reload,

      group: begin,
      undoLabel: undoTop?.label ?? null,
      undoAt: undoTop?.at ?? null,
      redoLabel: redoTop?.label ?? null,
      undo() {
        if (!undoTop) return;
        undoEntry(undoTop);
        setHistory((h) => ({ undo: h.undo.slice(0, -1), redo: [...h.redo, undoTop] }));
        notify(`Undone: ${undoTop.label}`);
      },
      redo() {
        if (!redoTop) return;
        redoEntry(redoTop);
        setHistory((h) => ({ undo: [...h.undo, redoTop], redo: h.redo.slice(0, -1) }));
        notify(`Redone: ${redoTop.label}`);
      },

      addMedicine(m) {
        const row: Medicine = { id: uid(), created_at: nowIso(), ...m, name: m.name.trim() };
        begin(`Added medicine ${row.name}`);
        insert('medicines', [row]);
        return row;
      },
      updateMedicine(id, p) {
        begin(`Changed ${medName(id)}`);
        patch('medicines', id, p);
      },

      addSale(medicineId, qty, amount) {
        begin(`Sale: ${medName(medicineId)} × ${qty}`);
        insert('sales', [{ id: uid(), medicine_id: medicineId, qty, amount, sold_at: nowIso() }]);
      },
      removeSale(id) {
        const s = data.sales.find((x) => x.id === id);
        begin(`Removed sale${s ? `: ${medName(s.medicine_id)}` : ''}`);
        remove('sales', id);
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
        begin(`Not in stock: ${medName(r.medicineId)}`);
        insert('requests', [row]);
      },
      setRequestStatus,
      removeRequest(id) {
        const r = data.requests.find((x) => x.id === id);
        begin(`Removed entry${r ? `: ${medName(r.medicine_id)}` : ''}`);
        remove('requests', id);
      },

      addPurchase(visit, medicineId, qty, rate) {
        begin(`Added ${medName(medicineId)} to a visit`);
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
        begin(`Changed ${old ? medName(old.medicine_id) : 'an item'} in a visit`);
        patch('purchases', id, p);
        if (old && old.rate !== p.rate) patch('medicines', old.medicine_id, { buy_price: p.rate });
      },
      removePurchase(id) {
        const old = data.purchases.find((x) => x.id === id);
        begin(`Removed ${old ? medName(old.medicine_id) : 'an item'} from a visit`);
        remove('purchases', id);
      },
      removeNote(id) {
        begin('Removed a visit note');
        remove('visit_notes', id);
      },
      removeVisit(id) {
        begin('Deleted a wholesaler visit');
        // Children first: the database will not delete a visit that still has rows pointing at it.
        data.purchases.filter((x) => x.visit_id === id).forEach((x) => remove('purchases', x.id));
        data.visit_notes.filter((x) => x.visit_id === id).forEach((x) => remove('visit_notes', x.id));
        remove('visits', id);
      },

      addWholesaler(name, phone) {
        const row: Wholesaler = { id: uid(), name: name.trim(), phone: phone.trim() || null, created_at: nowIso() };
        begin(`Added wholesaler ${row.name}`);
        insert('wholesalers', [row]);
        return row;
      },
      updateWholesaler(id, p) {
        begin('Changed a wholesaler');
        patch('wholesalers', id, p);
      },
      removeWholesaler(id) {
        begin(`Deleted wholesaler ${data.wholesalers.find((w) => w.id === id)?.name ?? ''}`.trim());
        // Orders keep going; they just no longer say which wholesaler was sending them.
        data.requests.filter((r) => r.wholesaler_id === id).forEach((r) => patch('requests', r.id, { wholesaler_id: null }));
        // Linked rows first: the database will not delete a row that others still point at.
        for (const v of data.visits.filter((x) => x.wholesaler_id === id)) {
          data.purchases.filter((x) => x.visit_id === v.id).forEach((x) => remove('purchases', x.id));
          data.visit_notes.filter((x) => x.visit_id === v.id).forEach((x) => remove('visit_notes', x.id));
          remove('visits', v.id);
        }
        // Anything else of theirs not tied to a visit.
        data.purchases.filter((x) => x.wholesaler_id === id && !data.visits.some((v) => v.id === x.visit_id)).forEach((x) => remove('purchases', x.id));
        data.visit_notes.filter((x) => x.wholesaler_id === id && !data.visits.some((v) => v.id === x.visit_id)).forEach((x) => remove('visit_notes', x.id));
        remove('wholesalers', id);
      },

      finishVisit(d, toNumber) {
        const now = nowIso();
        const w = d.wholesalerId;
        begin(`Visit to ${data.wholesalers.find((x) => x.id === w)?.name ?? 'wholesaler'}`);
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
        // Sample data / clear everything: earlier steps no longer apply.
        setHistory({ undo: [], redo: [] });
        setData(d);
      },
    };
  }, [data, loading, loadError, sync, toast, toastAt, notify, reload, history]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
