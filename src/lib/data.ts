// Fixed fictional inventory fixtures. Immutable across all checks.
// Runtime-immutable: the array and each nested item are frozen, so callers
// cannot mutate fixtures via findItem() or INVENTORY even in JS (strict mode
// throws on assignment; in either case the fixture value is not changed).
// snapshotInventory() remains a defensive-copy API returning mutable copies.

// Read-only shape returned by findItem() and exposed via INVENTORY.
export interface InventoryItem {
  readonly sku: string;
  readonly name: string;
  readonly stock: number;
  readonly capacity: number;
  readonly active: boolean;
}

// Mutable shape used for building fixtures and for defensive snapshot copies.
export interface MutableInventoryItem {
  sku: string;
  name: string;
  stock: number;
  capacity: number;
  active: boolean;
}

function freezeItem(item: MutableInventoryItem): InventoryItem {
  return Object.freeze(item) as InventoryItem;
}

const RAW_INVENTORY: readonly MutableInventoryItem[] = [
  { sku: 'PEN-01', name: 'Blue pens', stock: 20, capacity: 100, active: true },
  { sku: 'NOTE-01', name: 'Notebooks', stock: 0, capacity: 50, active: true },
  { sku: 'BOX-01', name: 'Archive boxes', stock: 8, capacity: 10, active: false },
];

// Runtime-immutable fixtures: a frozen array of frozen items.
export const INVENTORY: readonly InventoryItem[] = Object.freeze(
  RAW_INVENTORY.map(freezeItem),
);

// Returns a fresh mutable copy so callers can inspect/change a snapshot without
// affecting the fixtures or later previews.
export function snapshotInventory(): MutableInventoryItem[] {
  return INVENTORY.map((item) => ({ ...item }));
}

// Returns a frozen item reference. Because the item is frozen, a caller cannot
// mutate the fixture through the returned reference.
export function findItem(sku: string): InventoryItem | undefined {
  return INVENTORY.find((item) => item.sku === sku);
}
