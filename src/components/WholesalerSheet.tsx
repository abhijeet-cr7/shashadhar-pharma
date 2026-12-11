import { useState } from 'react';
import { daysSince, plural } from '../lib/format';
import { useStore } from '../lib/store';
import type { Wholesaler } from '../lib/types';
import { Sheet } from './Sheet';

/**
 * The app keeps about 6 months of visits on the phone. A wholesaler older than this may have
 * visits the phone has not loaded, which the database would refuse to leave behind, so only
 * newer ones can be deleted (an accidental add is always new).
 */
const DELETE_MAX_AGE_DAYS = 150;

/** Change a wholesaler's name or phone, or delete one added by mistake. */
export function WholesalerSheet({ w, onClose }: { w: Wholesaler; onClose(): void }) {
  const { data, updateWholesaler, removeWholesaler, notify } = useStore();
  const [name, setName] = useState(w.name);
  const [phone, setPhone] = useState(w.phone ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const visits = data.visits.filter((v) => v.wholesaler_id === w.id).length;
  const orders = data.requests.filter((r) => r.wholesaler_id === w.id).length;
  const canDelete = daysSince(w.created_at) <= DELETE_MAX_AGE_DAYS;

  if (confirmDelete) {
    return (
      <Sheet
        title={`Delete ${w.name}?`}
        onClose={onClose}
        onBack={() => setConfirmDelete(false)}
        footer={
          <div className="btn-row">
            <button
              className="btn danger"
              style={{ flex: 1 }}
              onClick={() => {
                removeWholesaler(w.id);
                notify(`Deleted ${w.name}`);
                onClose();
              }}
            >
              Yes, delete
            </button>
            <button className="btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
          </div>
        }
      >
        {visits === 0 && orders === 0 ? (
          <p style={{ marginTop: 0 }}>No visits with them yet, so nothing else changes.</p>
        ) : (
          <ul style={{ marginTop: 0, paddingLeft: 20 }}>
            {visits > 0 && <li>{plural(visits, 'visit')} with them will be deleted, with what was bought and noted.</li>}
            {orders > 0 && <li>{plural(orders, 'order')} will stay, without their name.</li>}
          </ul>
        )}
        <p className="help">Changed your mind later? Tap Undo at the top.</p>
      </Sheet>
    );
  }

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
        <input className="input num" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
      {canDelete ? (
        <button className="btn danger small" style={{ marginTop: 8 }} onClick={() => setConfirmDelete(true)}>
          Delete this wholesaler
        </button>
      ) : (
        <p className="help">This wholesaler has a long history, so it cannot be deleted. You can rename it instead.</p>
      )}
    </Sheet>
  );
}
