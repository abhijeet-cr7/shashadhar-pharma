import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { emptyData, type AppData, type TableName, type Tables } from './types';

export interface Since {
  column: string;
  iso: string;
}

/**
 * Storage used by the app. Writes return at once (the screen updates straight away);
 * in cloud mode they wait in an outbox on the phone until the database confirms them,
 * so nothing is lost when the signal drops.
 */
export interface Db {
  mode: 'local' | 'cloud';
  client: SupabaseClient | null;
  list<T extends TableName>(table: T, since?: Since): Promise<Tables[T][]>;
  insert<T extends TableName>(table: T, rows: Tables[T][]): void;
  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): void;
  remove(table: TableName, id: string): void;
  /** Entries saved on this phone but not yet in the database. */
  pendingCount(): number;
  /** Set when the database refused an entry (not for being offline). */
  lastError(): string | null;
  flush(): Promise<void>;
  discardFirstPending(): void;
  subscribe(cb: () => void): () => void;
}

type Row = Record<string, unknown> & { id: string };

// ---------------------------------------------------------------- this device only

const LOCAL_KEY = 'store-counter-local-db-v1';

function createLocalDb(): Db {
  const read = (): AppData => {
    try {
      return { ...emptyData(), ...JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}') };
    } catch {
      return emptyData();
    }
  };
  // Read storage on every call: "Load sample data" and "Clear everything" replace it from outside.
  const rows = (t: TableName) => read()[t] as unknown as Row[];
  const put = (t: TableName, r: Row[]) => localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...read(), [t]: r }));

  return {
    mode: 'local',
    client: null,
    async list(table, since) {
      const all = rows(table);
      const out = since ? all.filter((r) => Date.parse(String(r[since.column])) >= Date.parse(since.iso)) : all;
      return out.slice() as unknown as Tables[typeof table][];
    },
    insert(table, newRows) {
      // Same as the cloud: a row that is already there is left alone (no duplicates).
      const have = new Set(rows(table).map((r) => r.id));
      put(table, [...rows(table), ...(newRows as unknown as Row[]).filter((r) => !have.has(r.id))]);
    },
    update(table, id, patch) {
      put(table, rows(table).map((r) => (r.id === id ? { ...r, ...patch } : r)));
    },
    remove(table, id) {
      put(table, rows(table).filter((r) => r.id !== id));
    },
    pendingCount: () => 0,
    lastError: () => null,
    flush: async () => {},
    discardFirstPending: () => {},
    subscribe: () => () => {},
  };
}

export function replaceLocalData(d: AppData) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(d));
}

// ---------------------------------------------------------------- Supabase

type Op =
  | { kind: 'insert'; table: TableName; rows: Row[] }
  | { kind: 'update'; table: TableName; id: string; patch: Record<string, unknown> }
  | { kind: 'remove'; table: TableName; id: string };

const OUTBOX_KEY = 'store-counter-outbox-v1';

function errorText(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}

const isNetworkError = (e: unknown) =>
  !navigator.onLine || /fetch|network|load failed|timed? ?out|aborted/i.test(errorText(e));

function createCloudDb(url: string, key: string): Db {
  const client = createClient(url, key);
  let outbox: Op[] = (() => {
    try {
      return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]') as Op[];
    } catch {
      return [];
    }
  })();
  let error: string | null = null;
  let flushing = false;
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((f) => f());
  const persist = () => {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
    notify();
  };

  async function run(op: Op) {
    const t = client.from(op.table);
    if (op.kind === 'insert') return (await t.upsert(op.rows, { onConflict: 'id', ignoreDuplicates: true })).error;
    if (op.kind === 'update') return (await t.update(op.patch).eq('id', op.id)).error;
    return (await t.delete().eq('id', op.id)).error;
  }

  async function flush() {
    if (flushing) return;
    flushing = true;
    try {
      while (outbox.length > 0) {
        let err: unknown = null;
        try {
          err = await run(outbox[0]);
        } catch (e) {
          err = e;
        }
        if (err) {
          // Offline: try again later. Refused: keep it and show the reason; never drop data silently.
          error = isNetworkError(err) ? null : `The database refused an entry: ${errorText(err)}`;
          break;
        }
        outbox = outbox.slice(1);
        error = null;
        persist();
      }
    } finally {
      flushing = false;
      notify();
    }
  }

  const enqueue = (op: Op) => {
    outbox = [...outbox, op];
    persist();
    void flush();
  };

  window.addEventListener('online', () => void flush());
  setInterval(() => void flush(), 20_000);

  return {
    mode: 'cloud',
    client,
    async list(table, since) {
      const out: Row[] = [];
      const page = 1000;
      for (let from = 0; ; from += page) {
        let q = client.from(table).select('*').order('id').range(from, from + page - 1);
        if (since) q = q.gte(since.column, since.iso);
        const { data, error: e } = await q;
        if (e) throw new Error(errorText(e));
        out.push(...((data ?? []) as Row[]));
        if (!data || data.length < page) break;
      }
      // Postgres numeric arrives as text; turn known number columns into numbers.
      return out.map(toNumbers) as unknown as Tables[typeof table][];
    },
    insert: (table, rows) => enqueue({ kind: 'insert', table, rows: rows as unknown as Row[] }),
    update: (table, id, patch) => enqueue({ kind: 'update', table, id, patch: patch as Record<string, unknown> }),
    remove: (table, id) => enqueue({ kind: 'remove', table, id }),
    pendingCount: () => outbox.length,
    lastError: () => error,
    flush,
    discardFirstPending() {
      outbox = outbox.slice(1);
      error = null;
      persist();
      void flush();
    },
    subscribe(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
  };
}

const NUMBER_COLUMNS = ['mrp', 'buy_price', 'qty', 'amount', 'rate'];
function toNumbers(r: Row): Row {
  const out: Row = { ...r };
  for (const c of NUMBER_COLUMNS) {
    if (typeof out[c] === 'string') out[c] = Number(out[c]);
  }
  return out;
}

// ---------------------------------------------------------------- pick one

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;

export const db: Db = url && key ? createCloudDb(url, key) : createLocalDb();
