import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Optional customer Google session (completely separate from team/admin auth). */
export const useCustomerAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      setCustomerSession: ({ token, user }) => set({ token, user }),
      clearCustomerSession: () => set({ token: null, user: null }),
    }),
    { name: 'merotable-customer-auth' }
  )
);
