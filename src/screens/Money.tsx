import { useMemo, useState } from 'react';
import { MedicineEditSheet } from '../components/MedicineEditSheet';
import { moneyMissed, STAR_MIN_ASKS, STAR_MIN_RETURN, type MissedRow } from '../lib/calc';
import { daysAgo, money, pct, plural } from '../lib/format';
import { useStore } from '../lib/store';
import type { Medicine } from '../lib/types';

export function Money() {
  const { data } = useStore();
  const [editing, setEditing] = useState<Medicine | null>(null);
  const s = useMemo(() => moneyMissed(data.requests, data.medicines, daysAgo(30).getTime()), [data.requests, data.medicines]);

  return (
    <div className="screen">
      <h1 className="screen-title">Money missed</h1>
      <p className="screen-sub">What customers asked for and could not get here, in the last 30 days.</p>

      <div className="stats">
        <div className="stat">
          <div className="label">Profit missed</div>
          <div className={`value${s.profitLost > 0 ? ' bad' : ''}`}>{money(s.profitLost)}</div>
          <div className="hint">Sales missed {money(s.salesLost)}</div>
        </div>
        <div className="stat">
          <div className="label">Won back</div>
          <div className={`value${s.profitWonBack > 0 ? ' good' : ''}`}>{money(s.profitWonBack)}</div>
          <div className="hint">Orders collected later</div>
        </div>
        <div className="stat">
          <div className="label">Times turned away</div>
          <div className="value">{s.customers}</div>
          <div className="hint">{s.rows.length} different medicines</div>
        </div>
      </div>

      {s.missingPrice > 0 && (
        <div className="note-box">
          {s.missingPrice === 1 ? '1 medicine is' : `${s.missingPrice} medicines are`} missing a selling or buying price, so
          their profit is not counted yet. Tap one to add it, or ask the rate on your next wholesaler visit.
        </div>
      )}

      {s.rows.length === 0 ? (
        <div className="panel empty">
          <strong>Nothing missed in the last 30 days</strong>
          Every time you tap Not in stock, the medicine shows up here.
        </div>
      ) : (
        <section className="panel">
          <table className="table missed">
            <thead>
              <tr>
                <th>Medicine</th>
                <th className="r">Asked</th>
                <th className="r">Profit missed</th>
                <th className="r">Return on cost</th>
                <th className="r">If lost for a year</th>
                <th>Advice</th>
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.medicine.id}>
                  <td>
                    <button className="btn quiet" style={{ padding: 0, minHeight: 0, color: 'var(--ink)', fontWeight: 650 }} onClick={() => setEditing(r.medicine)}>
                      {r.medicine.name}
                    </button>
                    {r.medicine.is_chronic && (
                      <div>
                        <span className="tag brand" style={{ marginTop: 4 }}>
                          Bought monthly
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="r num">{r.asks}</td>
                  <td className="r num">{r.profitLost != null ? money(r.profitLost) : <Missing />}</td>
                  <td className="r num">{r.returnPct != null ? pct(r.returnPct) : <Missing />}</td>
                  <td className="r num">{r.yearlyProfitLost != null ? money(r.yearlyProfitLost) : <span className="muted">—</span>}</td>
                  <td>
                    <Advice r={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="list missed-cards">
            {s.rows.map((r) => (
              <li key={r.medicine.id}>
                <button className="row-button missed-card" onClick={() => setEditing(r.medicine)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                    <span className="title" style={{ fontWeight: 650 }}>
                      {r.medicine.name}
                    </span>
                    <Advice r={r} />
                  </div>
                  <div className="line">
                    <span className="muted">Asked</span>
                    <span className="num">{plural(r.asks, 'time')}</span>
                  </div>
                  <div className="line">
                    <span className="muted">Profit missed</span>
                    <span className="num">{r.profitLost != null ? money(r.profitLost) : <Missing />}</span>
                  </div>
                  <div className="line">
                    <span className="muted">Return on cost</span>
                    <span className="num">{r.returnPct != null ? pct(r.returnPct) : <Missing />}</span>
                  </div>
                  {r.yearlyProfitLost != null && (
                    <div className="line">
                      <span className="muted">Bought monthly. Lost for a year</span>
                      <span className="num" style={{ color: 'var(--bad)', fontWeight: 650 }}>
                        {money(r.yearlyProfitLost)}
                      </span>
                    </div>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="help">
        <strong>Stock it</strong> means asked for at least {STAR_MIN_ASKS} times in 30 days, and it either earns {pct(STAR_MIN_RETURN)} or
        more on its buying price or customers buy it every month. Return on cost = (selling price − buying price) ÷ buying price.
        Tap a medicine to fix its prices.
      </p>

      {editing && <MedicineEditSheet medicine={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

const Missing = () => <span className="tag warn">Price needed</span>;

function Advice({ r }: { r: MissedRow }) {
  if (r.star) return <span className="tag good">Stock it</span>;
  if (r.asks >= 2) return <span className="tag">Watch</span>;
  return <span className="muted small">—</span>;
}
