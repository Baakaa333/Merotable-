import crypto from 'crypto';

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const generateQrToken = () => crypto.randomBytes(12).toString('hex');
export const generateSessionId = () => crypto.randomUUID();

export const isValidObjectId = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);

export const rooms = {
  kitchen: (restaurantId) => `rest_${restaurantId}_kitchen`,
  staff: (restaurantId) => `rest_${restaurantId}_staff`,
  table: (tableId, sessionId) => `table_${tableId}_${sessionId}`,
};

export const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
