import { RupeeInput } from './RupeeInput';
import { useEffect, useMemo, useRef, useState } from 'react';
import { searchMedicines } from '../lib/calc';
import { CATEGORIES, catalogFor, normName, searchCatalog, type CatalogItem } from '../lib/catalog';
import { num, price } from '../lib/format';
import { useStore, type NewMedicine } from '../lib/store';
import type { Medicine } from '../lib/types';
import { IconMic, IconPlus } from './Icons';

export const UNITS = ['strip', 'bottle', 'tube', 'box', 'piece'];

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechCtor = new () => SpeechRecognitionLike;
const Speech: SpeechCtor | undefined =
  (window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition;

/** Text box with an optional microphone button (Indian English). */
export function SearchBox({
  value,
  onChange,
  placeholder,
  autoFocus = true,
}: {
  value: string;
  onChange(v: string): void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) input.current?.focus();
    return () => rec.current?.stop();
  }, [autoFocus]);

  const listen = () => {
    if (!Speech) return;
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = new Speech();
    r.lang = 'en-IN';
    r.interimResults = false;
    r.onresult = (e) => onChange(e.results[0][0].transcript.replace(/\.$/, ''));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

  return (
    <div className="input-wrap">
      <input
        ref={input}
        className="input"
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {Speech && (
        <button
          type="button"
          className={`icon-btn${listening ? ' listening' : ''}`}
          onClick={listen}
          aria-label={listening ? 'Stop listening' : 'Say the medicine name'}
        >
          <IconMic />
        </button>
      )}
    </div>
  );
}

interface PickerProps {
  onPick(m: Medicine): void;
  /** Selling price must be filled when adding a new medicine (needed for a sale). */
  priceRequired?: boolean;
  /** Medicines to leave out (already picked). */
  exclude?: string[];
}

/** Shop medicines matching the search (brand or generic name) and the chosen category. */
function searchShop(medicines: Medicine[], query: string, category: string | null): Medicine[] {
  const q = query.trim().toLowerCase();
  const qn = normName(q);
  const inCategory = category ? medicines.filter((m) => catalogFor(m.name)?.category === category) : medicines;
  if (!q) return searchMedicines(inCategory, '', 1000);
  const starts: Medicine[] = [];
  const contains: Medicine[] = [];
  const generic: Medicine[] = [];
  for (const m of inCategory) {
    const n = normName(m.name);
    if (qn && n.startsWith(qn)) starts.push(m);
    else if (qn && n.includes(qn)) contains.push(m);
    else if (catalogFor(m.name)?.generic.toLowerCase().includes(q)) generic.push(m);
  }
  const byName = (a: Medicine, b: Medicine) => a.name.localeCompare(b.name);
  return [...starts.sort(byName), ...contains.sort(byName), ...generic.sort(byName)];
}

/**
 * Search box on top, category chips under it, then the shop's own medicines followed by
 * common Indian medicines. A common medicine is added to the shop the first time it is picked.
 */
export function MedicinePicker({ onPick, priceRequired = false, exclude = [] }: PickerProps) {
  const { data, addMedicine } = useStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [adding, setAdding] = useState<Partial<Medicine> | null>(null);
  const [fromCatalog, setFromCatalog] = useState(false);

  const shopNames = useMemo(() => new Set(data.medicines.map((m) => normName(m.name))), [data.medicines]);
  const shop = useMemo(
    () => searchShop(data.medicines.filter((m) => !exclude.includes(m.id)), query, category),
    [data.medicines, query, category, exclude],
  );
  const common = useMemo(
    () => searchCatalog(query, category).filter((c) => !shopNames.has(normName(c.name))),
    [query, category, shopNames],
  );
  const q = normName(query);
  const exact = q !== '' && (shopNames.has(q) || common.some((c) => normName(c.name) === q));

  if (adding) {
    return (
      <MedicineForm
        initial={adding}
        priceRequired={priceRequired}
        submitLabel="Add medicine"
        note={fromCatalog ? 'Usual price filled in. Check the pack and change it if it is different.' : undefined}
        focusName={!fromCatalog}
        onCancel={() => setAdding(null)}
        onSubmit={(v) => onPick(addMedicine(v))}
      />
    );
  }

  const pickCommon = (c: CatalogItem) => {
    setFromCatalog(true);
    setAdding({ name: c.name, unit: c.unit, mrp: c.mrp, is_chronic: c.chronic });
  };

  return (
    <div>
      <SearchBox value={query} onChange={setQuery} placeholder="Search medicine or salt name" />
      <div className="chips chips-scroll" role="group" aria-label="Medicine type">
        <button type="button" className="chip" aria-pressed={category === null} onClick={() => setCategory(null)}>
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            type="button"
            key={c}
            className="chip"
            aria-pressed={category === c}
            onClick={() => setCategory(category === c ? null : c)}
          >
            {c}
          </button>
        ))}
      </div>
      <ul className="list">
        {query.trim() && !exact && (
          <li>
            <button
              className="row row-button"
              onClick={() => {
                setFromCatalog(false);
                setAdding({ name: query.trim() });
              }}
            >
              <span className="icon-btn" style={{ color: 'var(--brand)' }}>
                <IconPlus />
              </span>
              <span className="grow">
                <span className="title" style={{ color: 'var(--brand)' }}>
                  Add “{query.trim()}”
                </span>
                <span className="meta" style={{ display: 'block' }}>
                  A new medicine, not in the list
                </span>
              </span>
            </button>
          </li>
        )}
      </ul>
      {shop.length > 0 && (
        <>
          <h3 className="list-heading">In your shop</h3>
          <ul className="list">
            {shop.map((m) => (
              <li key={m.id}>
                <button className="row row-button" onClick={() => onPick(m)}>
                  <span className="grow">
                    <span className="title">{m.name}</span>
                    <span className="meta" style={{ display: 'block' }}>
                      {m.mrp != null ? `${price(m.mrp)} per ${m.unit}` : `Per ${m.unit} · price not set`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {common.length > 0 && (
        <>
          <h3 className="list-heading">Common medicines</h3>
          <ul className="list">
            {common.map((c) => (
              <li key={c.name}>
                <button className="row row-button" onClick={() => pickCommon(c)}>
                  <span className="grow">
                    <span className="title">{c.name}</span>
                    <span className="meta" style={{ display: 'block' }}>
                      {c.generic} · about {price(c.mrp)} per {c.unit}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {shop.length === 0 && common.length === 0 && !query.trim() && (
        <p className="empty">Nothing in this group yet.</p>
      )}
    </div>
  );
}

interface FormProps {
  initial: Partial<Medicine>;
  priceRequired: boolean;
  submitLabel: string;
  onSubmit(v: NewMedicine): void;
  onCancel?: () => void;
  /** A short line shown above the form. */
  note?: string;
  /** Put the cursor in the name box (opens the phone keyboard). Off when everything is filled in. */
  focusName?: boolean;
}

export function MedicineForm({ initial, priceRequired, submitLabel, onSubmit, onCancel, note, focusName = true }: FormProps) {
  const [name, setName] = useState(initial.name ?? '');
  const [unit, setUnit] = useState(initial.unit ?? 'strip');
  const [mrp, setMrp] = useState(initial.mrp != null ? String(initial.mrp) : '');
  const [buy, setBuy] = useState(initial.buy_price != null ? String(initial.buy_price) : '');
  const [chronic, setChronic] = useState(initial.is_chronic ?? false);
  const mrpValue = num(mrp);
  const ok = name.trim() !== '' && (!priceRequired || mrpValue != null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSubmit({ name, unit, mrp: mrpValue, buy_price: num(buy), is_chronic: chronic });
      }}
    >
      {note && <p className="form-note">{note}</p>}
      <label className="field">
        <span>Medicine name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus={focusName} />
      </label>
      <div className="field">
        <span>Sold as one</span>
        <div className="chips">
          {UNITS.map((u) => (
            <button type="button" key={u} className="chip" aria-pressed={unit === u} onClick={() => setUnit(u)}>
              {u}
            </button>
          ))}
        </div>
      </div>
      <div className="fields-2">
        <label className="field">
          <span>Selling price (MRP)</span>
          <RupeeInput
            placeholder="per one"
            value={mrp}
            onChange={(e) => setMrp(e.target.value)}
          />
          {!priceRequired && <small>From the pack. Optional for now.</small>}
        </label>
        <label className="field">
          <span>Buying price</span>
          <RupeeInput
            placeholder="per one"
            value={buy}
            onChange={(e) => setBuy(e.target.value)}
          />
          <small>Wholesaler rate. Optional.</small>
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={chronic} onChange={(e) => setChronic(e.target.checked)} />
        <span>
          Long-term medicine
          <span className="muted small" style={{ display: 'block' }}>
            Customers buy it every month (diabetes, BP, thyroid, heart…)
          </span>
        </span>
      </label>
      <div className="btn-row" style={{ marginTop: 16 }}>
        <button className="btn primary" type="submit" disabled={!ok} style={{ flex: 1 }}>
          {submitLabel}
        </button>
        {onCancel && (
          <button className="btn" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
