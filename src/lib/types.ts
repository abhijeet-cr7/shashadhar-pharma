export interface Medicine {
  id: string;
  name: string;
  unit: string;
  mrp: number | null;
  buy_price: number | null;
  is_chronic: boolean;
  created_at: string;
}

export interface Wholesaler {
  id: string;
  name: string;
  phone: string | null;
  created_at: string;
}

export interface Sale {
  id: string;
  medicine_id: string;
  qty: number;
  amount: number;
  sold_at: string;
}

/**
 * A customer who will come back: waiting → ordered → arrived → called → collected, or lost.
 * A customer who left: noted → stocked (the medicine is on the shelf now).
 * noted = the customer did not wait; kept only as demand data.
 */
export type RequestStatus = 'waiting' | 'ordered' | 'arrived' | 'called' | 'collected' | 'lost' | 'noted' | 'stocked';

export interface CustomerRequest {
  id: string;
  medicine_id: string;
  qty: number;
  customer_name: string | null;
  customer_phone: string | null;
  will_return: boolean;
  status: RequestStatus;
  wholesaler_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Visit {
  id: string;
  wholesaler_id: string;
  visited_at: string;
}

export interface Purchase {
  id: string;
  visit_id: string | null;
  wholesaler_id: string;
  medicine_id: string;
  qty: number;
  rate: number;
  purchased_at: string;
}

export type NoteKind = 'hot' | 'rising' | 'short' | 'category' | 'new' | 'price';

export interface VisitNote {
  id: string;
  visit_id: string;
  wholesaler_id: string;
  kind: NoteKind;
  medicine_id: string | null;
  category: string | null;
  text: string | null;
  created_at: string;
}

export interface Tables {
  medicines: Medicine;
  wholesalers: Wholesaler;
  sales: Sale;
  requests: CustomerRequest;
  visits: Visit;
  purchases: Purchase;
  visit_notes: VisitNote;
}

export type TableName = keyof Tables;

export type AppData = { [K in TableName]: Tables[K][] };

export const TABLES: TableName[] = ['medicines', 'wholesalers', 'sales', 'requests', 'visits', 'purchases', 'visit_notes'];

export const emptyData = (): AppData => ({
  medicines: [],
  wholesalers: [],
  sales: [],
  requests: [],
  visits: [],
  purchases: [],
  visit_notes: [],
});

/** Customer orders still to be sorted out. */
export const OPEN_STATUSES: RequestStatus[] = ['waiting', 'ordered', 'arrived', 'called'];
/** Everything on the Pending list: customer orders, plus medicines to get in stock. */
export const PENDING_STATUSES: RequestStatus[] = [...OPEN_STATUSES, 'noted'];
