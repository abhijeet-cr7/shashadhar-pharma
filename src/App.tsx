import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { IconCross, IconOrders, IconRedo, IconRupee, IconSettings, IconToday, IconTrend, IconTruck, IconUndo } from './components/Icons';
import { db } from './lib/db';
import { longDate } from './lib/format';
import { StoreProvider, useStore } from './lib/store';
import { PENDING_STATUSES } from './lib/types';
import { Area } from './screens/Area';
import { Money } from './screens/Money';
import { Orders } from './screens/Orders';
import { SHOP_KEY, Settings } from './screens/Settings';
import { Today } from './screens/Today';
import { Visit } from './screens/Visit';

type Tab = 'today' | 'orders' | 'visit' | 'money' | 'area' | 'settings';

const TABS: { id: Exclude<Tab, 'settings'>; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'Today', icon: <IconToday /> },
  { id: 'orders', label: 'Orders', icon: <IconOrders /> },
  { id: 'visit', label: 'Wholesaler', icon: <IconTruck /> },
  { id: 'money', label: 'Money', icon: <IconRupee /> },
  { id: 'area', label: 'Area', icon: <IconTrend /> },
];

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(db.mode === 'local' ? null : undefined);

  useEffect(() => {
    const client = db.client;
    if (!client) return;
    void client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (db.mode === 'cloud') {
    if (session === undefined) return null;
    if (session === null) return <Login />;
  }
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const { data, loading, loadError, pending, syncError, toast, toastAt, undo, redo, undoLabel, redoLabel, undoAt } = useStore();
  // The toast after a change offers Undo; the toast after an undo offers Redo.
  const toastUndo = !!toast && undoAt != null && Math.abs(toastAt - undoAt) < 1500 && !/^(Undone|Redone)/.test(toast);
  const toastRedo = !!toast && toast.startsWith('Undone') && !!redoLabel;
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tab') as Tab | null) ?? 'today');
  const [shopName, setShopNameState] = useState(() => localStorage.getItem(SHOP_KEY) ?? 'My Medical Store');
  const setShopName = (s: string) => {
    setShopNameState(s);
    localStorage.setItem(SHOP_KEY, s);
  };
  useEffect(() => {
    sessionStorage.setItem('tab', tab);
    window.scrollTo(0, 0);
  }, [tab]);

  // The date changes at midnight: re-render so Today starts fresh even if the app stays open.
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Same count as the Pending tab: each customer order, plus each medicine to get in stock.
  const openOrders =
    data.requests.filter((r) => PENDING_STATUSES.includes(r.status) && r.status !== 'noted').length +
    new Set(data.requests.filter((r) => r.status === 'noted').map((r) => r.medicine_id)).size;
  const syncState = syncError ? 'error' : pending > 0 || loadError ? 'waiting' : '';
  const syncText = db.mode === 'local' ? 'This device only' : syncError ? 'Not saved' : pending > 0 ? `${pending} waiting` : loadError ? 'Offline' : 'Saved';

  return (
    <div className="app">
      <nav className="nav" aria-label="Main">
        <div className="brand-block">
          <strong>{shopName}</strong>
          <span>{longDate(new Date())}</span>
        </div>
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.icon}
            <span>{t.label}</span>
            {t.id === 'orders' && openOrders > 0 && <span className="badge num">{openOrders}</span>}
          </button>
        ))}
      </nav>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{shopName}</h1>
            <div className="date date-in-bar">{longDate(new Date())}</div>
          </div>
          <div className="spacer" />
          <span className={`sync ${syncState || 'ok'}`} title={syncError ?? syncText}>
            <i /> <span className="sync-text">{syncText}</span>
          </span>
          <div className="history-btns">
            <button
              className="icon-btn"
              onClick={undo}
              disabled={!undoLabel}
              aria-label={undoLabel ? `Undo: ${undoLabel}` : 'Nothing to undo'}
              title={undoLabel ? `Undo: ${undoLabel}` : 'Nothing to undo'}
            >
              <IconUndo />
              <span className="history-text">Undo</span>
            </button>
            <button
              className="icon-btn"
              onClick={redo}
              disabled={!redoLabel}
              aria-label={redoLabel ? `Redo: ${redoLabel}` : 'Nothing to redo'}
              title={redoLabel ? `Redo: ${redoLabel}` : 'Nothing to redo'}
            >
              <IconRedo />
              <span className="history-text">Redo</span>
            </button>
          </div>
          <button
            className="icon-btn"
            aria-label="Settings"
            aria-pressed={tab === 'settings'}
            onClick={() => setTab(tab === 'settings' ? 'today' : 'settings')}
          >
            <IconSettings />
          </button>
        </header>

        {loading && data.medicines.length === 0 ? (
          <div className="screen empty">Loading…</div>
        ) : (
          <>
            {loadError && db.mode === 'cloud' && (
              <div className="screen" style={{ paddingBottom: 0 }}>
                <div className="note-box">No internet. Showing what this phone saved last. New entries are kept and sent later.</div>
              </div>
            )}
            {tab === 'today' && <Today />}
            {tab === 'orders' && <Orders />}
            {tab === 'visit' && <Visit />}
            {tab === 'money' && <Money />}
            {tab === 'area' && <Area />}
            {tab === 'settings' && <Settings shopName={shopName} setShopName={setShopName} />}
          </>
        )}
      </div>

      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          {toastUndo && (
            <button className="toast-action" onClick={undo}>
              Undo
            </button>
          )}
          {toastRedo && (
            <button className="toast-action" onClick={redo}>
              Redo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="login">
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const { error: err } = await db.client!.auth.signInWithPassword({ email: email.trim(), password });
          setBusy(false);
          if (err) setError(err.message === 'Invalid login credentials' ? 'Email or password is wrong.' : err.message);
        }}
      >
        <div className="logo-mark">
          <IconCross />
        </div>
        <h1>Store Counter</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 20 }}>
          Sign in once on this phone. It stays signed in.
        </p>
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <div className="note-box error">{error}</div>}
        <button className="btn primary block big" disabled={busy || !email || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
