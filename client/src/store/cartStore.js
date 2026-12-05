import { create } from 'zustand';

/** Customer cart: { [menuItemId]: { quantity, notes } } - reset whenever the table session changes. */
export const useCartStore = create((set, get) => ({
  lines: {},
  add: (id) => {
    const lines = get().lines;
    const cur = lines[id] || { quantity: 0, notes: '' };
    set({ lines: { ...lines, [id]: { ...cur, quantity: Math.min(cur.quantity + 1, 50) } } });
  },
  decrement: (id) => {
    const lines = { ...get().lines };
    const cur = lines[id];
    if (!cur) return;
    if (cur.quantity <= 1) delete lines[id];
    else lines[id] = { ...cur, quantity: cur.quantity - 1 };
    set({ lines });
  },
  remove: (id) => {
    const lines = { ...get().lines };
    delete lines[id];
    set({ lines });
  },
  setNotes: (id, notes) => {
    const cur = get().lines[id];
    if (!cur) return;
    set({ lines: { ...get().lines, [id]: { ...cur, notes: notes.slice(0, 200) } } });
  },
  clear: () => set({ lines: {} }),
}));
