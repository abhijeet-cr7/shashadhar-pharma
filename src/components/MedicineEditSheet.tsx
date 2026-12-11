import { useStore } from '../lib/store';
import type { Medicine } from '../lib/types';
import { MedicineForm } from './MedicinePicker';
import { Sheet } from './Sheet';

export function MedicineEditSheet({ medicine, onClose }: { medicine: Medicine; onClose(): void }) {
  const { updateMedicine, notify } = useStore();
  return (
    <Sheet title="Edit medicine" onClose={onClose}>
      <MedicineForm
        initial={medicine}
        priceRequired={false}
        submitLabel="Save"
        onCancel={onClose}
        onSubmit={(v) => {
          updateMedicine(medicine.id, { ...v, name: v.name.trim() });
          notify('Saved');
          onClose();
        }}
      />
    </Sheet>
  );
}
