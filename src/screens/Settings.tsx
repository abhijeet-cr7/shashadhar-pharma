import { useMemo, useState } from 'react';
import { MedicineEditSheet } from '../components/MedicineEditSheet';
import { SearchBox } from '../components/MedicinePicker';
import { Sheet } from '../components/Sheet';
import { searchMedicines } from '../lib/calc';
import { db, replaceLocalData } from '../lib/db';
import { price } from '../lib/format';
import { sampleData } from '../lib/sample';
import { useStore } from '../lib/store';
import { emptyData, type Medicine, type Wholesaler } from '../lib/types';

export const SHOP_KEY = 'store-counter-shop-name';

export function Settings({ shopName, setShopName }: { shopName: string; setShopName(s: string): void }) {
  const store = useStore();
  const { data, pending, syncError } = store;
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [editingW, setEditingW] = useState<Wholesaler | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const meds = useMemo(() => searchMedicines(data.medicines, query, 200), [data.medicines, query]);

  const backup = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `store-counter-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="screen">
      <h1 className="screen-title">Settings</h1>
      <p className="screen-sub">Shop details, medicine prices and backups.</p>

      <div className="two-col">
        <div>
          <section className="panel">
            <div className="panel-head">
              <h2>Shop</h2>
            </div>
            <div className="panel-body">
              <label className="field" style={{ margin: 0 }}>
                <span>Shop name</span>
                <input className="input" value={shopName} onChange={(e) => setShopName(e.target.value)} />
              </label>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Saving</h2>
            </div>
            <div className="panel-body">
              {db.mode === 'local' ? (
                <p style={{ margin: 0 }}>
                  <strong>This device only.</strong> Data is kept in this browser. Connect the online database (see the
                  setup guide) before real daily use, so nothing is lost if the phone is changed.
                </p>
              ) : (
                <>
                  <p style={{ margin: '0 0 8px' }}>
                    <strong>Online database.</strong>{' '}
                    {pending === 0 ? 'Everything is saved.' : `${pending} entries are waiting for internet. They are kept on this phone.`}
                  </p>
                  {syncError && (
                    <>
                      <div className="note-box error">{syncError}</div>
                      <div className="btn-row">
                        <button className="btn" onClick={() => void db.flush()}>
                          Try again
                        </button>
                        <button className="btn danger" onClick={() => db.discardFirstPending()}>
                          Skip that entry
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
              <div className="btn-row" style={{ marginTop: 12 }}>
                <button className="btn" onClick={backup}>
                  Download backup
                </button>
                {db.mode === 'cloud' && db.client && (
                  <button className="btn" onClick={() => void db.client!.auth.signOut()}>
                    Sign out
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Wholesalers</h2>
            </div>
            {data.wholesalers.length === 0 ? (
              <div className="empty">Added from the Wholesaler visit screen.</div>
            ) : (
              <ul className="list">
                {data.wholesalers.map((w) => (
                  <li key={w.id}>
                    <button className="row row-button" onClick={() => setEditingW(w)}>
                      <span className="grow title">{w.name}</span>
                      <span className="muted small num">{w.phone ?? ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {db.mode === 'local' && (
            <section className="panel">
              <div className="panel-head">
                <h2>Try it out</h2>
              </div>
              <div className="panel-body">
                <p style={{ marginTop: 0 }}>Fill the app with made-up sales and orders to see how every screen looks.</p>
                <div className="btn-row">
                  <button
                    className="btn"
                    onClick={() => {
                      const d = sampleData();
                      replaceLocalData(d);
                      store.replaceAll(d);
                      store.notify('Sample data loaded');
                    }}
                  >
                    Load sample data
                  </button>
                  <button className="btn danger" onClick={() => setConfirmClear(true)}>
                    Clear everything
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>

        <section className="panel">
          <div className="panel-head">
            <h2>Medicines ({data.medicines.length})</h2>
          </div>
          <div className="panel-body" style={{ paddingBottom: 0 }}>
            <SearchBox value={query} onChange={setQuery} placeholder="Search medicines" autoFocus={false} />
          </div>
          <ul className="list" style={{ marginTop: 8 }}>
            {meds.map((m) => (
              <li key={m.id}>
                <button className="row row-button" onClick={() => setEditing(m)}>
                  <span className="grow">
                    <span className="title">{m.name}</span>
                    <span className="meta" style={{ display: 'block' }}>
                      Sell {m.mrp != null ? price(m.mrp) : '—'} · Buy {m.buy_price != null ? price(m.buy_price) : '—'} per {m.unit}
                    </span>
                  </span>
                  {m.is_chronic && <span className="tag brand">Monthly</span>}
                </button>
              </li>
            ))}
            {meds.length === 0 && <li className="empty">No medicines found.</li>}
          </ul>
        </section>
      </div>

      {editing && <MedicineEditSheet medicine={editing} onClose={() => setEditing(null)} />}
      {editingW && <WholesalerSheet w={editingW} onClose={() => setEditingW(null)} />}
      {confirmClear && (
        <Sheet
          title="Clear everything?"
          onClose={() => setConfirmClear(false)}
          footer={
            <div className="btn-row">
              <button
                className="btn danger"
                style={{ flex: 1 }}
                onClick={() => {
                  replaceLocalData(emptyData());
                  store.replaceAll(emptyData());
                  setConfirmClear(false);
                  store.notify('Cleared');
                }}
              >
                Yes, delete all
              </button>
              <button className="btn" style={{ flex: 1 }} onClick={() => setConfirmClear(false)}>
                Keep
              </button>
            </div>
          }
        >
          <p style={{ margin: 0 }}>All sales, orders and visits on this device will be deleted. This cannot be undone.</p>
        </Sheet>
      )}
    </div>
  );
}

function WholesalerSheet({ w, onClose }: { w: Wholesaler; onClose(): void }) {
  const { updateWholesaler, notify } = useStore();
  const [name, setName] = useState(w.name);
  const [phone, setPhone] = useState(w.phone ?? '');
  return (
    <Sheet
      title="Edit wholesaler"
      onClose={onClose}
      footer={
        <button
          className="btn primary block big"
          disabled={!name.trim()}
          onClick={() => {
            updateWholesaler(w.id, { name: name.trim(), phone: phone.trim() || null });
            notify('Saved');
            onClose();
          }}
        >
          Save
        </button>
      }
    >
      <label className="field">
        <span>Name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Phone</span>
        <input className="input num" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
    </Sheet>
  );
}
