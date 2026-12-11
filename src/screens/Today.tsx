import { RupeeInput } from '../components/RupeeInput';
import { useMemo, useState } from 'react';
import { IconPlus, IconX } from '../components/Icons';
import { MedicinePicker } from '../components/MedicinePicker';
import { Sheet, Stepper } from '../components/Sheet';
import { clock, money, num, plural, price, startOfDay, ts } from '../lib/format';
import { useStore } from '../lib/store';
import type { Medicine } from '../lib/types';

export function Today() {
  const { data, removeSale, removeRequest, notify } = useStore();
  const [sheet, setSheet] = useState<'sell' | 'away' | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const start = startOfDay().getTime();
  const names = useMemo(() => new Map(data.medicines.map((m) => [m.id, m])), [data.medicines]);
  const sales = data.sales.filter((s) => ts(s.sold_at) >= start).sort((a, b) => ts(b.sold_at) - ts(a.sold_at));
  const away = data.requests.filter((r) => ts(r.created_at) >= start).sort((a, b) => ts(b.created_at) - ts(a.created_at));
  // A customer who came back and collected was not lost after all.
  const stillAway = away.filter((r) => r.status !== 'collected').length;
  const wonBack = away.length - stillAway;
  const total = sales.reduce((s, x) => s + x.amount, 0);

  return (
    <div className="screen">
      <div className="stats">
        <div className="stat">
          <div className="label">Sales today</div>
          <div className="value">{money(total)}</div>
          <div className="hint">{plural(sales.length, 'sale')}</div>
        </div>
        <div className="stat">
          <div className="label">Turned away today</div>
          <div className={`value${stillAway ? ' bad' : ''}`}>{stillAway}</div>
          <div className="hint">
            {wonBack > 0
              ? `${wonBack} came back and collected`
              : stillAway
                ? 'In Orders, under Pending'
                : 'No one so far'}
          </div>
        </div>
      </div>

      <div className="actions">
        <button className="btn primary big" onClick={() => setSheet('sell')}>
          <IconPlus /> Sell
        </button>
        <button className="btn big" onClick={() => setSheet('away')}>
          <IconX /> Not in stock
        </button>
      </div>

      <div className="today-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Sold today</h2>
            <span className="muted small">Starts fresh every morning</span>
          </div>
          {sales.length === 0 ? (
            <div className="empty">
              <strong>No sales yet today</strong>
              Tap Sell to record the first one.
            </div>
          ) : (
            <ul className="list">
              {sales.map((s) => {
                const m = names.get(s.medicine_id);
                const open = selected === s.id;
                return (
                  <li key={s.id}>
                    <button className="row row-button" onClick={() => setSelected(open ? null : s.id)} aria-expanded={open}>
                      <span className="muted small num" style={{ width: 64 }}>
                        {clock(s.sold_at)}
                      </span>
                      <span className="grow">
                        <span className="title">{m?.name ?? 'Unknown'}</span>
                        <span className="meta" style={{ display: 'block' }}>
                          {s.qty} {m?.unit ?? ''}
                          {s.qty === 1 ? '' : 's'}
                        </span>
                      </span>
                      <span className="amount num">{money(s.amount)}</span>
                    </button>
                    {open && (
                      <div className="btn-row" style={{ padding: '0 16px 12px 92px' }}>
                        <button
                          className="btn danger small"
                          onClick={() => {
                            removeSale(s.id);
                            setSelected(null);
                          }}
                        >
                          Remove this sale
                        </button>
                        <button className="btn small" onClick={() => setSelected(null)}>
                          Keep
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Asked for, not in stock</h2>
          </div>
          {away.length === 0 ? (
            <div className="empty">Nobody turned away today.</div>
          ) : (
            <ul className="list">
              {away.map((r) => {
                const m = names.get(r.medicine_id);
                const open = selected === r.id;
                return (
                  <li key={r.id}>
                    <button className="row row-button" onClick={() => setSelected(open ? null : r.id)} aria-expanded={open}>
                      <span className="grow">
                        <span className="title">{m?.name ?? 'Unknown'}</span>
                        <span className="meta" style={{ display: 'block' }}>
                          {r.qty} {m?.unit ?? ''}
                          {r.qty === 1 ? '' : 's'} ·{' '}
                          {r.status === 'collected'
                            ? `Asked at ${clock(r.created_at)}`
                            : (r.customer_name ?? (r.will_return ? 'Customer will come back' : 'To get in stock'))}
                        </span>
                      </span>
                      {r.status === 'collected' ? (
                        <span className="tag good">Collected</span>
                      ) : (
                        <span className="muted small num">{clock(r.created_at)}</span>
                      )}
                    </button>
                    {open && (
                      <div className="btn-row" style={{ padding: '0 16px 12px' }}>
                        <button
                          className="btn danger small"
                          onClick={() => {
                            removeRequest(r.id);
                            setSelected(null);
                            notify(`Removed: ${m?.name ?? 'entry'}`);
                          }}
                        >
                          Remove, added by mistake
                        </button>
                        <button className="btn small" onClick={() => setSelected(null)}>
                          Keep
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {sheet === 'sell' && <SellSheet onClose={() => setSheet(null)} />}
      {sheet === 'away' && <NotInStockSheet onClose={() => setSheet(null)} />}
    </div>
  );
}

function SellSheet({ onClose }: { onClose(): void }) {
  const { addSale, updateMedicine, notify } = useStore();
  const [med, setMed] = useState<Medicine | null>(null);
  const [qty, setQty] = useState(1);
  const [amount, setAmount] = useState('');
  const [edited, setEdited] = useState(false);

  const unitPrice = med?.mrp ?? null;
  const shown = edited ? amount : unitPrice != null ? String(+(unitPrice * qty).toFixed(2)) : amount;
  const value = num(shown);

  if (!med) {
    return (
      <Sheet title="Sell" onClose={onClose}>
        <MedicinePicker onPick={setMed} priceRequired />
      </Sheet>
    );
  }

  const save = () => {
    if (value == null) return;
    addSale(med.id, qty, value);
    if (med.mrp == null && qty > 0) updateMedicine(med.id, { mrp: +(value / qty).toFixed(2) });
    notify(`Sold: ${med.name} × ${qty}`);
    onClose();
  };

  return (
    <Sheet
      title="Sell"
      onClose={onClose}
      onBack={() => setMed(null)}
      footer={
        <button className="btn primary block big" onClick={save} disabled={value == null}>
          Save sale · {value != null ? money(value) : '—'}
        </button>
      }
    >
      <div className="picked">
        <div className="grow">
          <strong>{med.name}</strong>
          <span className="muted small">{unitPrice != null ? `${price(unitPrice)} per ${med.unit}` : 'No price set yet'}</span>
        </div>
      </div>
      <div className="field">
        <span>How many {med.unit}s</span>
        <Stepper value={qty} onChange={setQty} />
      </div>
      <label className="field">
        <span>Amount taken</span>
        <RupeeInput
          value={shown}
          onChange={(e) => {
            setEdited(true);
            setAmount(e.target.value);
          }}
        />
        <small>Change it if you gave a discount.</small>
      </label>
    </Sheet>
  );
}

function NotInStockSheet({ onClose }: { onClose(): void }) {
  const { addRequest, notify } = useStore();
  const [med, setMed] = useState<Medicine | null>(null);
  const [qty, setQty] = useState(1);
  const [willReturn, setWillReturn] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);

  if (!med) {
    return (
      <Sheet title="Not in stock" onClose={onClose}>
        <p className="muted" style={{ marginTop: 0 }}>
          Which medicine did the customer ask for?
        </p>
        <MedicinePicker onPick={setMed} />
      </Sheet>
    );
  }

  const save = () => {
    addRequest({ medicineId: med.id, qty, willReturn, name, phone: consent ? phone : '' });
    notify(willReturn ? `Order saved: ${med.name}` : `Added to Pending: ${med.name}`);
    onClose();
  };

  return (
    <Sheet
      title="Not in stock"
      onClose={onClose}
      onBack={() => setMed(null)}
      footer={
        <button className="btn primary block big" onClick={save}>
          Save
        </button>
      }
    >
      <div className="picked">
        <div className="grow">
          <strong>{med.name}</strong>
          <span className="muted small">Goes to Orders, under Pending</span>
        </div>
      </div>
      <div className="field">
        <span>How many {med.unit}s</span>
        <Stepper value={qty} onChange={setQty} />
      </div>
      <label className="check">
        <input type="checkbox" checked={willReturn} onChange={(e) => setWillReturn(e.target.checked)} />
        <span>
          Customer will come back for it
          <span className="muted small" style={{ display: 'block' }}>
            Tick to note who, so you can call them when it arrives.
          </span>
        </span>
      </label>
      {willReturn && (
        <>
          <label className="field">
            <span>Customer name (optional)</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </label>
          <label className="field">
            <span>Phone number (optional)</span>
            <input
              className="input num"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="off"
            />
          </label>
          {phone.trim() && (
            <label className="check">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>Customer agreed to a call when it arrives</span>
            </label>
          )}
          <p className="help">The phone number is deleted once the order is closed.</p>
        </>
      )}
    </Sheet>
  );
}
