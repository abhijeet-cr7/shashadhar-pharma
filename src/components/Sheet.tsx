import { useEffect, type ReactNode } from 'react';
import { IconBack, IconX } from './Icons';

interface Props {
  title: string;
  onClose(): void;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Slides up from the bottom on phones; a centred box on tablets. */
export function Sheet({ title, onClose, onBack, footer, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          {onBack && (
            <button className="icon-btn" onClick={onBack} aria-label="Back">
              <IconBack />
            </button>
          )}
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <IconX />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, min = 1 }: { value: number; onChange(n: number): void; min?: number }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="One less">
        −
      </button>
      <input
        inputMode="numeric"
        aria-label="Quantity"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
          onChange(Number.isFinite(n) ? Math.max(min, n) : min);
        }}
      />
      <button type="button" onClick={() => onChange(value + 1)} aria-label="One more">
        +
      </button>
    </div>
  );
}
