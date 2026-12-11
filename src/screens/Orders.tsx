import { useMemo, useState } from 'react';
import { IconPhone } from '../components/Icons';
import { ago, daysAgo, daysSince, shortDate, ts } from '../lib/format';
import { useStore } from '../lib/store';
import { OPEN_STATUSES, type CustomerRequest, type RequestStatus } from '../lib/types';

const STATUS_LABEL: Record<RequestStatus, string> = {
  waiting: 'Waiting',
  ordered: 'Ordered',
  arrived: 'Arrived',
  called: 'Customer called',
  collected: 'Collected',
  lost: 'Not collected',
  noted: 'Did not wait',
};

export function Orders() {
  const { data } = useStore();
  const [tab, setTab] = useState<'open' | 'closed'>('open');

  const open = data.requests
    .filter((r) => OPEN_STATUSES.includes(r.status))
    .sort((a, b) => ts(a.created_at) - ts(b.created_at));
  const since = daysAgo(30).getTime();
  const closed = data.requests
    .filter((r) => !OPEN_STATUSES.includes(r.status) && ts(r.updated_at) >= since)
    .sort((a, b) => ts(b.updated_at) - ts(a.updated_at));

  return (
    <div className="screen">
      <h1 className="screen-title">Orders</h1>
      <p className="screen-sub">Customers who asked for something you did not have. They stay here until sorted.</p>

      <div className="segmented" role="group" aria-label="Show">
        <button aria-pressed={tab === 'open'} onClick={() => setTab('open')}>
          Pending ({open.length})
        </button>
        <button aria-pressed={tab === 'closed'} onClick={() => setTab('closed')}>
          Closed, last 30 days
        </button>
      </div>

      {tab === 'open' ? (
        open.length === 0 ? (
          <div className="panel empty">
            <strong>No pending orders</strong>
            When a customer will come back for a medicine, tap Not in stock on the Today screen.
          </div>
        ) : (
          <div className="orders-grid">
            {open.map((r) => (
              <OrderCard key={r.id} r={r} />
            ))}
          </div>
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
            onClick={() => set('collected', 'Collected. Order closed')}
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
    </section>
  );
}

function ClosedRow({ r }: { r: CustomerRequest }) {
  const names = useNames();
  const tone = r.status === 'collected' ? 'good' : r.status === 'lost' ? 'bad' : '';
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
