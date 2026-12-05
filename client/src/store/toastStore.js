import { create } from 'zustand';

let counter = 0;

export const useToastStore = create((set, get) => ({
  toasts: [],
  push: (message, type = 'info', duration = 4000) => {
    const id = ++counter;
    set({ toasts: [...get().toasts, { id, message, type }] });
    setTimeout(() => get().dismiss(id), duration);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = {
  success: (m) => useToastStore.getState().push(m, 'success'),
  error: (m) => useToastStore.getState().push(m, 'error', 5500),
  info: (m) => useToastStore.getState().push(m, 'info'),
};
