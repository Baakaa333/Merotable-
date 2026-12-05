import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Per-tab storage so Admin, Kitchen, Staff, and Super Admin can stay logged in simultaneously in separate tabs.
export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      restaurant: null,
      setSession: ({ token, user, restaurant }) => set({ token, user, restaurant }),
      setRestaurant: (restaurant) => set({ restaurant }),
      logout: () => set({ token: null, user: null, restaurant: null }),
    }),
    {
      name: 'merotable-auth',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
