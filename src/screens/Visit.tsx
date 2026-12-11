import { useEffect, useMemo, useState } from 'react';
import { IconPlus, IconTruck, IconX } from '../components/Icons';
import { MedicinePicker } from '../components/MedicinePicker';
import { Sheet } from '../components/Sheet';
import { shoppingList } from '../lib/calc';
import { ago, daysAgo, num, plural, ts, uid } from '../lib/format';
import { useStore, type VisitDraft } from '../lib/store';
import { OPEN_STATUSES, type NoteKind, type Wholesaler } from '../lib/types';

const DRAFT_KEY = 'store-counter-visit-draft';

export const CATEGORIES = [
  'Diabetes',
  'BP & heart',
  'Antibiotics',
  'Gastric & acidity',
  'Pain & fever',
  'Cough & cold',
  'Vitamins',
  'Skin',
  'Thyroid',
  'Child care',
  "Women's health",
  'Other',
];

type Question = { kind: NoteKind; text: string; answer: 'medicines' | 'categories' | 'text' };

/** One short question a day, so a visit never takes long. Index = day of week (0 = Sunday). */
const QUESTIONS: Question[] = [
  { kind: 'hot', text: 'What is selling fastest in the area this week?', answer: 'medicines' },
  { kind: 'hot', text: 'What is selling fastest in the area this week?', answer: 'medicines' },
  { kind: 'category', text: 'Which kind of medicine is bringing in the most money?', answer: 'categories' },
  { kind: 'rising', text: 'Did anything suddenly start selling more?', answer: 'medicines' },
  { kind: 'new', text: 'Any new launch or scheme being pushed?', answer: 'text' },
  { kind: 'hot', text: 'What are other chemists ordering the most?', answer: 'medicines' },
  { kind: 'price', text: 'Anything going short soon, or price going up?', answer: 'medicines' },
];

const todaysQuestion = () => QUESTIONS[new Date().getDay()];

function loadDraft(): VisitDraft | null {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as VisitDraft | null;
  } catch {
    return null;
  }
}

export function Visit() {
  const [draft, setDraft] = useState<VisitDraft | null>(loadDraft);

  useEffect(() => {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  }, [draft]);

  const start = (w: Wholesaler) =>
    setDraft({
      id: uid(),
      wholesalerId: w.id,
      startedAt: new Date().toISOString(),
      items: {},
      extra: [],
      rates: {},
      shortIds: [],
      question: { kind: todaysQuestion().kind, medicineIds: [], categories: [], text: '' },
    });

  return draft ? <ActiveVisit draft={draft} setDraft={setDraft} /> : <ChooseWholesaler onStart={start} />;
}

function ChooseWholesaler({ onStart }: { onStart(w: Wholesaler): void }) {
  const { data, addWholesaler } = useStore();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const waiting = shoppingList(data.requests, data.medicines);
  const since = daysAgo(30).getTime();
  const recent = useMemo(
    () => [...data.visits].filter((v) => ts(v.visited_at) >= since).sort((a, b) => ts(b.visited_at) - ts(a.visited_at)).slice(0, 8),
    [data.visits, since],
  );
  const wName = new Map(data.wholesalers.map((w) => [w.id, w.name]));

  return (
    <div className="screen">
      <h1 className="screen-title">Wholesaler visit</h1>
      <p className="screen-sub">
        {waiting.length > 0
          ? `${plural(waiting.length, 'medicine')} to buy for waiting customers. Pick where you are.`
          : 'Pick the wholesaler you are visiting.'}
      </p>

      <section className="panel">
        <div className="panel-head">
          <h2>Where are you?</h2>
        </div>
        <ul className="list">
          {[...data.wholesalers]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((w) => (
              <li key={w.id}>
                <button className="row row-button" onClick={() => onStart(w)}>
                  <span className="icon-btn" style={{ color: 'var(--brand)' }}>
                    <IconTruck />
                  </span>
                  <span className="grow">
                    <span className="title">{w.name}</span>
                    {w.phone && (
                      <span className="meta num" style={{ display: 'block' }}>
                        {w.phone}
                      </span>
                    )}
                  </span>
                  <span className="muted small">Start</span>
                </button>
              </li>
            ))}
          <li>
            <button className="row row-button" onClick={() => setAdding(true)}>
              <span className="icon-btn" style={{ color: 'var(--brand)' }}>
                <IconPlus />
              </span>
              <span className="title" style={{ color: 'var(--brand)' }}>
                Add a wholesaler
              </span>
            </button>
          </li>
        </ul>
      </section>

      {recent.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <h2>Recent visits</h2>
          </div>
          <ul className="list">
            {recent.map((v) => {
              const bought = data.purchases.filter((p) => p.visit_id === v.id).length;
              return (
                <li key={v.id} className="row">
                  <span className="grow">
                    <span className="title">{wName.get(v.wholesaler_id) ?? 'Wholesaler'}</span>
                    <span className="meta" style={{ display: 'block' }}>
                      {plural(bought, 'item')} bought
                    </span>
                  </span>
                  <span className="muted small">{ago(v.visited_at)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {adding && (
        <Sheet
          title="Add a wholesaler"
          onClose={() => setAdding(false)}
          footer={
            <button
              className="btn primary block big"
              disabled={!name.trim()}
              onClick={() => {
                const w = addWholesaler(name, phone);
                setAdding(false);
                setName('');
                setPhone('');
                onStart(w);
              }}
            >
              Add and start visit
            </button>
          }
        >
          <label className="field">
            <span>Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span>Phone (optional)</span>
            <input className="input num" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
        </Sheet>
      )}
    </div>
  );
}

function ActiveVisit({ draft, setDraft }: { draft: VisitDraft; setDraft(d: VisitDraft | null): void }) {
  const { data, finishVisit, notify } = useStore();
  const [picker, setPicker] = useState<'extra' | 'short' | 'answer' | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const med = useMemo(() => new Map(data.medicines.map((m) => [m.id, m])), [data.medicines]);
  const wholesaler = data.wholesalers.find((w) => w.id === draft.wholesalerId);
  const list = shoppingList(data.requests, data.medicines);
  const q = QUESTIONS[new Date(draft.startedAt).getDay()];

  const update = (p: Partial<VisitDraft>) => setDraft({ ...draft, ...p });

  // Medicines customers asked about that have no buying price yet (and are not being bought now).
  const covered = new Set([
    ...Object.entries(draft.items)
      .filter(([, v]) => v.action === 'bought')
      .map(([id]) => id),
    ...draft.extra.map((x) => x.medicineId),
  ]);
  const since = daysAgo(30).getTime();
  const needRate = [
    ...new Set(
      data.requests
        .filter((r) => OPEN_STATUSES.includes(r.status) || ts(r.created_at) >= since)
        .map((r) => r.medicine_id),
    ),
  ]
    .map((id) => med.get(id))
    .filter((m): m is NonNullable<typeof m> => !!m && m.buy_price == null && !covered.has(m.id));

  const finish = () => {
    finishVisit(draft, num);
    setDraft(null);
    notify('Visit saved');
  };

  let step = 0;
  return (
    <div className="screen">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <h1 className="screen-title">{wholesaler?.name ?? 'Wholesaler'}</h1>
          <p className="screen-sub">Fill what you can. Everything can be skipped.</p>
        </div>
        <button className="btn quiet" onClick={() => setConfirmCancel(true)}>
          Cancel visit
        </button>
      </div>

      {list.length > 0 && (
        <div className="visit-section">
          <h2>
            <span className="step">{++step}</span> Customers are waiting for
          </h2>
          <p>Bought it now, they will send it, or they do not have it.</p>
          <section className="panel">
            <ul className="list">
              {list.map((item) => {
                const ans = draft.items[item.medicine.id];
                const set = (action: 'bought' | 'deliver' | 'none') =>
                  update({
                    items: {
                      ...draft.items,
                      [item.medicine.id]: {
                        action,
                        qty: ans?.qty ?? String(item.qty),
                        rate: ans?.rate ?? (item.medicine.buy_price != null ? String(item.medicine.buy_price) : ''),
                      },
                    },
                  });
                return (
                  <li key={item.medicine.id} className="buy-item">
                    <div className="head">
                      <div>
                        <div className="title" style={{ fontWeight: 650 }}>
                          {item.medicine.name}
                        </div>
                        <div className="muted small">
                          {item.qty} {item.medicine.unit}
                          {item.qty === 1 ? '' : 's'} · {plural(item.customers, 'customer')}
                        </div>
                      </div>
                    </div>
                    <div className="choice three">
                      <button aria-pressed={ans?.action === 'bought'} onClick={() => set('bought')}>
                        Bought
                      </button>
                      <button aria-pressed={ans?.action === 'deliver'} onClick={() => set('deliver')}>
                        Will send
                      </button>
                      <button aria-pressed={ans?.action === 'none'} onClick={() => set('none')}>
                        Not available
                      </button>
                    </div>
                    {ans?.action === 'bought' && (
                      <div className="fields-2">
                        <label className="field" style={{ margin: 0 }}>
                          <span>Quantity</span>
                          <input
                            className="input num"
                            inputMode="numeric"
                            value={ans.qty}
                            onChange={(e) =>
                              update({ items: { ...draft.items, [item.medicine.id]: { ...ans, qty: e.target.value } } })
                            }
                          />
                        </label>
                        <label className="field" style={{ margin: 0 }}>
                          <span>Rate per {item.medicine.unit}</span>
                          <input
                            className="input num"
                            inputMode="decimal"
                            placeholder="₹"
                            value={ans.rate}
                            onChange={(e) =>
                              update({ items: { ...draft.items, [item.medicine.id]: { ...ans, rate: e.target.value } } })
                            }
                          />
                        </label>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      <div className="visit-section">
        <h2>
          <span className="step">{++step}</span> Other things you bought
        </h2>
        <p>Regular stock. The rate is saved so profit can be worked out.</p>
        <section className="panel">
          <ul className="list">
            {draft.extra.map((x) => {
              const m = med.get(x.medicineId);
              const set = (p: Partial<typeof x>) =>
                update({ extra: draft.extra.map((e) => (e.key === x.key ? { ...e, ...p } : e)) });
              return (
                <li key={x.key} className="buy-item">
                  <div className="head">
                    <div className="title" style={{ fontWeight: 650 }}>
                      {m?.name}
                    </div>
                    <button
                      className="icon-btn"
                      aria-label={`Remove ${m?.name}`}
                      onClick={() => update({ extra: draft.extra.filter((e) => e.key !== x.key) })}
                      style={{ width: 36, height: 36 }}
                    >
                      <IconX />
                    </button>
                  </div>
                  <div className="fields-2">
                    <label className="field" style={{ margin: 0 }}>
                      <span>Quantity</span>
                      <input className="input num" inputMode="numeric" value={x.qty} onChange={(e) => set({ qty: e.target.value })} />
                    </label>
                    <label className="field" style={{ margin: 0 }}>
                      <span>Rate per {m?.unit ?? 'one'}</span>
                      <input
                        className="input num"
                        inputMode="decimal"
                        placeholder="₹"
                        value={x.rate}
                        onChange={(e) => set({ rate: e.target.value })}
                      />
                    </label>
                  </div>
                </li>
              );
            })}
            <li>
              <button className="row row-button" onClick={() => setPicker('extra')}>
                <span className="icon-btn" style={{ color: 'var(--brand)' }}>
                  <IconPlus />
                </span>
                <span className="title" style={{ color: 'var(--brand)' }}>
                  Add an item
                </span>
              </button>
            </li>
          </ul>
        </section>
      </div>

      {needRate.length > 0 && (
        <div className="visit-section">
          <h2>
            <span className="step">{++step}</span> Ask the rate
          </h2>
          <p>Customers asked for these. Their rate tells you how much profit you are missing.</p>
          <section className="panel">
            <ul className="list">
              {needRate.map((m) => (
                <li key={m.id} className="row">
                  <span className="grow title">{m.name}</span>
                  <input
                    className="input compact num"
                    style={{ width: 120 }}
                    inputMode="decimal"
                    placeholder={`₹ per ${m.unit}`}
                    aria-label={`Rate for ${m.name}`}
                    value={draft.rates[m.id] ?? ''}
                    onChange={(e) => update({ rates: { ...draft.rates, [m.id]: e.target.value } })}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <div className="visit-section">
        <h2>
          <span className="step">{++step}</span> What did they not have today?
        </h2>
        <p>Short supply in the market. Whoever can get these wins the customer.</p>
        <PickedChips
          ids={draft.shortIds}
          names={med}
          onRemove={(id) => update({ shortIds: draft.shortIds.filter((x) => x !== id) })}
          onAdd={() => setPicker('short')}
        />
      </div>

      <div className="visit-section">
        <h2>
          <span className="step">{++step}</span> Today’s question
        </h2>
        <p>
          <strong style={{ color: 'var(--ink)' }}>“{q.text}”</strong>
        </p>
        {q.answer === 'medicines' && (
          <PickedChips
            ids={draft.question.medicineIds}
            names={med}
            onRemove={(id) =>
              update({ question: { ...draft.question, medicineIds: draft.question.medicineIds.filter((x) => x !== id) } })
            }
            onAdd={() => setPicker('answer')}
          />
        )}
        {q.answer === 'categories' && (
          <div className="chips" style={{ marginLeft: 36 }}>
            {CATEGORIES.map((c) => {
              const on = draft.question.categories.includes(c);
              return (
                <button
                  key={c}
                  className="chip"
                  aria-pressed={on}
                  onClick={() =>
                    update({
                      question: {
                        ...draft.question,
                        categories: on ? draft.question.categories.filter((x) => x !== c) : [...draft.question.categories, c],
                      },
                    })
                  }
                >
                  {c}
                </button>
              );
            })}
          </div>
        )}
        {q.answer === 'text' && (
          <textarea
            className="input"
            rows={3}
            style={{ marginLeft: 36, width: 'calc(100% - 36px)' }}
            placeholder="What did they say?"
            value={draft.question.text}
            onChange={(e) => update({ question: { ...draft.question, text: e.target.value } })}
          />
        )}
      </div>

      <div className="sticky-foot">
        <button className="btn primary block big" onClick={finish}>
          Finish visit
        </button>
      </div>

      {picker && (
        <Sheet
          title={picker === 'extra' ? 'Add an item' : picker === 'short' ? 'Not available today' : 'Pick a medicine'}
          onClose={() => setPicker(null)}
        >
          <MedicinePicker
            exclude={
              picker === 'short' ? draft.shortIds : picker === 'answer' ? draft.question.medicineIds : draft.extra.map((x) => x.medicineId)
            }
            onPick={(m) => {
              if (picker === 'extra') {
                update({
                  extra: [
                    ...draft.extra,
                    { key: uid(), medicineId: m.id, qty: '1', rate: m.buy_price != null ? String(m.buy_price) : '' },
                  ],
                });
              } else if (picker === 'short') {
                update({ shortIds: [...draft.shortIds, m.id] });
              } else {
                update({ question: { ...draft.question, medicineIds: [...draft.question.medicineIds, m.id] } });
              }
              setPicker(null);
            }}
          />
        </Sheet>
      )}

      {confirmCancel && (
        <Sheet
          title="Cancel this visit?"
          onClose={() => setConfirmCancel(false)}
          footer={
            <div className="btn-row">
              <button className="btn danger" style={{ flex: 1 }} onClick={() => setDraft(null)}>
                Yes, throw it away
              </button>
              <button className="btn" style={{ flex: 1 }} onClick={() => setConfirmCancel(false)}>
                Keep filling
              </button>
            </div>
          }
        >
          <p style={{ margin: 0 }}>Nothing from this visit will be saved.</p>
        </Sheet>
      )}
    </div>
  );
}

function PickedChips({
  ids,
  names,
  onRemove,
  onAdd,
}: {
  ids: string[];
  names: Map<string, { name: string; buy_price: number | null }>;
  onRemove(id: string): void;
  onAdd(): void;
}) {
  return (
    <div className="chips" style={{ marginLeft: 36 }}>
      {ids.map((id) => (
        <button key={id} className="chip" aria-pressed="true" onClick={() => onRemove(id)} aria-label={`Remove ${names.get(id)?.name}`}>
          {names.get(id)?.name}
          <IconX />
        </button>
      ))}
      <button className="chip" onClick={onAdd}>
        <IconPlus /> Add medicine
      </button>
    </div>
  );
}

