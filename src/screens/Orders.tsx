import { useMemo, useState } from 'react';
import { IconPhone } from '../components/Icons';
import { RupeeInput } from '../components/RupeeInput';
import { Sheet, Stepper } from '../components/Sheet';
import { ago, daysAgo, daysSince, money, num, price, shortDate, ts } from '../lib/format';
import { useStore } from '../lib/store';
import { OPEN_STATUSES, PENDING_STATUSES, type CustomerRequest, type RequestStatus } from '../lib/types';

const STATUS_LABEL: Record<RequestStatus, string> = {
  waiting: 'Waiting',
  ordered: 'Ordered',
  arrived: 'Arrived',
  called: 'Customer called',
  collected: 'Collected',
  lost: 'Not collected',
  noted: 'To get in stock',
  stocked: 'Now in stock',
};

export function Orders() {
  const { data } = useStore();
  const [tab, setTab] = useState<'open' | 'closed'>('open');

  const open = data.requests
    .filter((r) => OPEN_STATUSES.includes(r.status))
    .sort((a, b) => ts(a.created_at) - ts(b.created_at));
  // Customers who did not wait: the medicine just needs to be in stock next time.
  const toStock = useMemo(() => {
    const groups = new Map<string, CustomerRequest[]>();
    for (const r of data.requests.filter((x) => x.status === 'noted')) {
      groups.set(r.medicine_id, [...(groups.get(r.medicine_id) ?? []), r]);
    }
    // Newest ask first, inside each group and between groups.
    return [...groups.values()]
      .map((g) => g.sort((a, b) => ts(b.created_at) - ts(a.created_at)))
      .sort((a, b) => ts(b[0].created_at) - ts(a[0].created_at));
  }, [data.requests]);
  const since = daysAgo(30).getTime();
  const closed = data.requests
    .filter((r) => !PENDING_STATUSES.includes(r.status) && ts(r.updated_at) >= since)
    .sort((a, b) => ts(b.updated_at) - ts(a.updated_at));

  return (
    <div className="screen">
      <h1 className="screen-title">Orders</h1>
      <p className="screen-sub">Customers who asked for something you did not have. They stay here until sorted.</p>

      <div className="segmented" role="group" aria-label="Show">
        <button aria-pressed={tab === 'open'} onClick={() => setTab('open')}>
          Pending ({open.length + toStock.length})
        </button>
        <button aria-pressed={tab === 'closed'} onClick={() => setTab('closed')}>
          Closed, last 30 days
        </button>
      </div>

      {tab === 'open' ? (
        open.length + toStock.length === 0 ? (
          <div className="panel empty">
            <strong>Nothing pending</strong>
            When a medicine is not in stock, tap Not in stock on the Today screen.
          </div>
        ) : (
          <>
            {open.length > 0 && (
              <>
                <h2 className="group-title">
                  Customers coming back <span className="muted">({open.length})</span>
                </h2>
                <div className="orders-grid">
                  {open.map((r) => (
                    <OrderCard key={r.id} r={r} />
                  ))}
                </div>
              </>
            )}
            {toStock.length > 0 && (
              <>
                <h2 className="group-title">
                  Get it in stock <span className="muted">({toStock.length})</span>
                </h2>
                <p className="muted small" style={{ margin: '-4px 0 10px' }}>
                  Customers asked and left. Tap Now in stock once it is on the shelf.
                </p>
                <section className="panel">
                  <ul className="list">
                    {toStock.map((g) => (
                      <StockRow key={g[0].medicine_id} asks={g} />
                    ))}
                  </ul>
                </section>
              </>
            )}
          </>
        )
      ) : closed.length === 0 ? (
        <div className="panel empty">Nothing closed in the last 30 days.</div>
      ) : (
        <section className="panel">
          <ul className="list">
            {closed.map((r) => (
              <ClosedRow key={r.id} r={r} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function useNames() {
  const { data } = useStore();
  return useMemo(
    () => ({
      med: new Map(data.medicines.map((m) => [m.id, m])),
      wholesaler: new Map(data.wholesalers.map((w) => [w.id, w.name])),
    }),
    [data.medicines, data.wholesalers],
  );
}

function OrderCard({ r }: { r: CustomerRequest }) {
  const { setRequestStatus, removeRequest, notify } = useStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const names = useNames();
  const m = names.med.get(r.medicine_id);
  const days = daysSince(r.created_at);
  const late = r.status === 'waiting' && days >= 2;
  const set = (s: RequestStatus, msg: string) => {
    setRequestStatus(r.id, s);
    notify(msg);
  };

  return (
    <section className="panel order-card" style={late ? { borderLeft: '4px solid var(--bad)' } : undefined}>
      <div className="top">
        <div className="grow">
          <div className="name">
            {m?.name ?? 'Unknown'} <span className="muted num">× {r.qty}</span>
          </div>
          <div className="who">
            {r.customer_name ?? 'No name'}
            {r.customer_phone && (
              <>
                {' · '}
                <a href={`tel:${r.customer_phone}`} className="num">
                  {r.customer_phone}
                </a>
              </>
            )}
          </div>
          <div className="muted small">
            Asked {ago(r.created_at)}
            {r.wholesaler_id && names.wholesaler.get(r.wholesaler_id) ? ` · from ${names.wholesaler.get(r.wholesaler_id)}` : ''}
          </div>
        </div>
        <span className={`tag ${late ? 'bad' : r.status === 'arrived' || r.status === 'called' ? 'good' : 'brand'}`}>
          {late ? `Waiting ${days} days` : STATUS_LABEL[r.status]}
        </span>
      </div>

      <div className="btn-row">
        {(r.status === 'waiting' || r.status === 'ordered') && (
          <button className="btn primary" onClick={() => set('arrived', 'Marked as arrived')}>
            It has arrived
          </button>
        )}
        {r.status === 'waiting' && (
          <button className="btn" onClick={() => set('ordered', 'Marked as ordered')}>
            Ordered
          </button>
        )}
        {r.status === 'arrived' && r.customer_phone && (
          <a className="btn primary" href={`tel:${r.customer_phone}`} onClick={() => setRequestStatus(r.id, 'called')}>
            <IconPhone /> Call customer
          </a>
        )}
        {(r.status === 'arrived' || r.status === 'called') && (
          <button
            className={`btn${r.status === 'called' || !r.customer_phone ? ' primary' : ''}`}
            onClick={() => setCollecting(true)}
          >
            Collected
          </button>
        )}
        <button className="btn quiet" style={{ marginLeft: 'auto' }} onClick={() => set('lost', 'Order closed')}>
          Not coming
        </button>
      </div>
      {confirmDelete ? (
        <div className="btn-row" style={{ marginTop: 8 }}>
          <span className="muted small grow">Delete this entry completely?</span>
          <button
            className="btn danger small"
            onClick={() => {
              removeRequest(r.id);
              notify(`Removed: ${m?.name ?? 'entry'}`);
            }}
          >
            Yes, delete
          </button>
          <button className="btn small" onClick={() => setConfirmDelete(false)}>
            Keep
          </button>
        </div>
      ) : (
        <button className="link-btn" onClick={() => setConfirmDelete(true)}>
          Added by mistake?
        </button>
      )}
      {collecting && <CollectSheet r={r} onClose={() => setCollecting(false)} />}
    </section>
  );
}

function ClosedRow({ r }: { r: CustomerRequest }) {
  const names = useNames();
  const tone = r.status === 'collected' || r.status === 'stocked' ? 'good' : r.status === 'lost' ? 'bad' : '';
  return (
    <li className="row">
      <span className="grow">
        <span className="title">
          {names.med.get(r.medicine_id)?.name ?? 'Unknown'} <span className="muted num">× {r.qty}</span>
        </span>
        <span className="meta" style={{ display: 'block' }}>
          Asked {shortDate(r.created_at)}
        </span>
      </span>
      <span className={`tag ${tone}`}>{STATUS_LABEL[r.status]}</span>
    </li>
  );
}

/** A medicine customers asked for and did not wait for (newest ask first). */
function StockRow({ asks }: { asks: CustomerRequest[] }) {
  const { setRequestStatus, removeRequest, notify, group } = useStore();
  const names = useNames();
  const m = names.med.get(asks[0].medicine_id);
  const [mistake, setMistake] = useState(false);
  const units = asks.reduce((sum, r) => sum + r.qty, 0);
  return (
    <li className="stock-row">
      <div className="row" style={{ paddingBottom: 6 }}>
        <span className="grow">
          <span className="title">{m?.name ?? 'Unknown'}</span>
          <span className="meta" style={{ display: 'block' }}>
            {asks.length === 1 ? 'Asked once' : `Asked ${asks.length} times`} · {units} {m?.unit ?? ''}
            {units === 1 ? '' : 's'} · last {ago(asks[0].created_at)}
          </span>
        </span>
        <button
          className="btn small"
          onClick={() => {
            group(`${m?.name ?? 'Medicine'}: now in stock`);
            asks.forEach((r) => setRequestStatus(r.id, 'stocked'));
            notify(`${m?.name ?? 'Medicine'}: now in stock`);
          }}
        >
          Now in stock
        </button>
      </div>
      <div style={{ padding: '0 16px 10px' }}>
        {mistake ? (
          <div className="btn-row">
            <span className="muted small grow">
              {asks.length === 1 ? 'Delete this entry?' : 'Delete the latest of these entries?'}
            </span>
            <button
              className="btn danger small"
              onClick={() => {
                removeRequest(asks[0].id);
                setMistake(false);
                notify(`Removed: ${m?.name ?? 'entry'}`);
              }}
            >
              Yes, delete
            </button>
            <button className="btn small" onClick={() => setMistake(false)}>
              Keep
            </button>
          </div>
        ) : (
          <button className="link-btn" style={{ marginTop: 0 }} onClick={() => setMistake(true)}>
            Added by mistake?
          </button>
        )}
      </div>
    </li>
  );
}

/** The customer picked up their order: close it and record the sale for today. */
function CollectSheet({ r, onClose }: { r: CustomerRequest; onClose(): void }) {
  const { data, addSale, updateMedicine, setRequestStatus, notify, group } = useStore();
  const med = data.medicines.find((m) => m.id === r.medicine_id);
  const [qty, setQty] = useState(r.qty);
  const [amount, setAmount] = useState('');
  const [edited, setEdited] = useState(false);
  const unitPrice = med?.mrp ?? null;
  const shown = edited ? amount : unitPrice != null ? String(+(unitPrice * qty).toFixed(2)) : amount;
  const value = num(shown);

  const save = () => {
    if (value == null) return;
    // One undo step: the sale and the closed order go back together.
    group(`Collected: ${med?.name ?? 'order'}`);
    addSale(r.medicine_id, qty, value);
    if (med && med.mrp == null && qty > 0) updateMedicine(med.id, { mrp: +(value / qty).toFixed(2) });
    setRequestStatus(r.id, 'collected');
    notify(`Collected and sold: ${med?.name ?? 'medicine'} × ${qty}`);
    onClose();
  };

  return (
    <Sheet
      title="Collected"
      onClose={onClose}
      footer={
        <button className="btn primary block big" onClick={save} disabled={value == null}>
          Save sale · {value != null ? money(value) : '—'}
        </button>
      }
    >
      <div className="picked">
        <div className="grow">
          <strong>{med?.name ?? 'Medicine'}</strong>
          <span className="muted small">
            {r.customer_name ? `${r.customer_name} · ` : ''}
            {unitPrice != null ? `${price(unitPrice)} per ${med?.unit ?? 'one'}` : 'No price set yet'}
          </span>
        </div>
      </div>
      <div className="field">
        <span>How many {med?.unit ?? 'unit'}s did they take</span>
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
        <small>Change it if you gave a discount. It is added to today’s sales.</small>
      </label>
    </Sheet>
  );
}
