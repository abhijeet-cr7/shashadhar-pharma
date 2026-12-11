import { useEffect, useMemo, useRef, useState } from 'react';
import { searchMedicines } from '../lib/calc';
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

/** Search the medicine list, or add a new medicine without leaving the screen. */
export function MedicinePicker({ onPick, priceRequired = false, exclude = [] }: PickerProps) {
  const { data, addMedicine } = useStore();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const results = useMemo(
    () => searchMedicines(data.medicines.filter((m) => !exclude.includes(m.id)), query),
    [data.medicines, query, exclude],
  );
  const exact = results.some((m) => m.name.toLowerCase() === query.trim().toLowerCase());

  if (adding) {
    return (
      <MedicineForm
        initial={{ name: query.trim() }}
        priceRequired={priceRequired}
        submitLabel="Add medicine"
        onCancel={() => setAdding(false)}
        onSubmit={(v) => onPick(addMedicine(v))}
      />
    );
  }

  return (
    <div>
      <SearchBox value={query} onChange={setQuery} placeholder="Type or say the medicine name" />
      <ul className="list" style={{ marginTop: 8 }}>
        {query.trim() && !exact && (
          <li>
            <button className="row row-button" onClick={() => setAdding(true)}>
              <span className="icon-btn" style={{ color: 'var(--brand)' }}>
                <IconPlus />
              </span>
              <span className="grow">
                <span className="title" style={{ color: 'var(--brand)' }}>
                  Add “{query.trim()}”
                </span>
                <span className="meta" style={{ display: 'block' }}>
                  Not in the list yet
                </span>
              </span>
            </button>
          </li>
        )}
        {results.map((m) => (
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
        {results.length === 0 && !query.trim() && (
          <li className="empty">
            <strong>No medicines yet</strong>
            Type a name above to add the first one.
          </li>
        )}
      </ul>
    </div>
  );
}

interface FormProps {
  initial: Partial<Medicine>;
  priceRequired: boolean;
  submitLabel: string;
  onSubmit(v: NewMedicine): void;
  onCancel?: () => void;
}

export function MedicineForm({ initial, priceRequired, submitLabel, onSubmit, onCancel }: FormProps) {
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
      <label className="field">
        <span>Medicine name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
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
          <input
            className="input num"
            inputMode="decimal"
            placeholder="₹ per one"
            value={mrp}
            onChange={(e) => setMrp(e.target.value)}
          />
          {!priceRequired && <small>From the pack. Optional for now.</small>}
        </label>
        <label className="field">
          <span>Buying price</span>
          <input
            className="input num"
            inputMode="decimal"
            placeholder="₹ per one"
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
