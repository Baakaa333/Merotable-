export const formatMoney = (amount, currency = 'NPR') =>
  `${currency} ${Number(amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export const formatElapsed = (from, now = Date.now()) => {
  const secs = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const minutesSince = (from, now = Date.now()) => Math.floor((now - new Date(from).getTime()) / 60000);

export const formatTime = (date) =>
  new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export const shortId = (id) => String(id).slice(-5).toUpperCase();

/** Replace an item by _id (or append) - makes socket handlers idempotent. */
export const upsertById = (list, item) => {
  const id = String(item._id ?? item.id);
  const idx = list.findIndex((x) => String(x._id ?? x.id) === id);
  if (idx === -1) return [...list, item];
  const copy = list.slice();
  copy[idx] = item;
  return copy;
};

export const removeById = (list, id) => list.filter((x) => String(x._id ?? x.id) !== String(id));

export const CALL_LABELS = {
  water: 'Water',
  cutlery: 'Cutlery / Napkins',
  bill: 'Request Bill',
  help: 'Other Help',
};

export const ROLE_HOME = {
  superadmin: '/super-admin',
  admin: '/admin',
  kitchen: '/kitchen',
  staff: '/staff',
};
