import { useMemo } from 'react';
import { areaTrends, type TrendItem } from '../lib/calc';
import { daysAgo, plural, shortDate } from '../lib/format';
import { useStore } from '../lib/store';

export function Area() {
  const { data } = useStore();
  const s = useMemo(
    () => areaTrends(data.visit_notes, data.visits, data.medicines, data.sales, data.purchases, daysAgo(30).getTime()),
    [data.visit_notes, data.visits, data.medicines, data.sales, data.purchases],
  );
  const wName = new Map(data.wholesalers.map((w) => [w.id, w.name]));
  const topCat = s.categories[0]?.mentions ?? 1;

  return (
    <div className="screen">
      <h1 className="screen-title">Area trends</h1>
      <p className="screen-sub">
        What wholesalers told you in the last 30 days · {plural(s.visits, 'visit')} to {plural(s.wholesalers, 'wholesaler')}.
      </p>

      {s.visits === 0 ? (
        <div className="panel empty">
          <strong>No visits recorded yet</strong>
          Use Wholesaler visit each day. One question a day builds this picture.
        </div>
      ) : (
        <div className="two-col">
          <div>
            <TrendPanel
              title="Selling fast in the area"
              empty="No answers yet. Asked on Sunday, Monday, Wednesday and Friday."
              items={s.fast}
            />
            <TrendPanel title="Short supply in the market" empty="Nothing reported short." items={s.short} />
          </div>
          <div>
            <section className="panel">
              <div className="panel-head">
                <h2>Where the money is</h2>
                <span className="muted small">Asked on Tuesdays</span>
              </div>
              {s.categories.length === 0 ? (
                <div className="empty">No answers yet.</div>
              ) : (
                <div style={{ padding: '8px 0' }}>
                  {s.categories.map((c) => (
                    <div className="bar-row" key={c.name}>
                      <span>{c.name}</span>
                      <span className="bar">
                        <i style={{ width: `${(c.mentions / topCat) * 100}%` }} />
                      </span>
                      <span className="num muted small">{c.mentions}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <TrendPanel title="Going short or price going up" empty="Nothing reported. Asked on Saturdays." items={s.priceUp} />
            <section className="panel">
              <div className="panel-head">
                <h2>New launches and schemes</h2>
                <span className="muted small">Asked on Thursdays</span>
              </div>
              {s.launches.length === 0 ? (
                <div className="empty">Nothing reported.</div>
              ) : (
                <ul className="list">
                  {s.launches.map((l, i) => (
                    <li className="row" key={i}>
                      <span className="grow">
                        <span>{l.text}</span>
                        <span className="meta" style={{ display: 'block' }}>
                          {wName.get(l.wholesalerId) ?? 'Wholesaler'} · {shortDate(l.at)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

function TrendPanel({ title, empty, items }: { title: string; empty: string; items: TrendItem[] }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
      </div>
      {items.length === 0 ? (
        <div className="empty">{empty}</div>
      ) : (
        <ul className="list">
          {items.map((t) => (
            <li className="row" key={t.key}>
              <span className="grow">
                <span className="title">{t.label}</span>
                <span className="meta" style={{ display: 'block' }}>
                  Named by {plural(t.wholesalers, 'wholesaler')}
                  {t.mentions > t.wholesalers ? `, ${t.mentions} times` : ''}
                  {t.rising ? ' · picking up' : ''}
                </span>
              </span>
              {t.stocked ? <span className="tag good">You stock it</span> : <span className="tag bad">Not stocked</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
