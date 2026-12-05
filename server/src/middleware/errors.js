import { HttpError } from '../utils/helpers.js';

/** Blocks suspended restaurants from accepting new orders. Expects req.restaurant to be set. */
export const requireActiveSubscription = (req, res, next) => {
  if (!req.restaurant || req.restaurant.subscriptionStatus !== 'active') {
    return res.status(403).json({
      code: 'SUBSCRIPTION_SUSPENDED',
      message: 'This restaurant is not accepting orders right now. Please ask a staff member for help.',
    });
  }
  next();
};

export const notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return res.status(409).json({ message: `A record with that ${field} already exists` });
  }
  if (err?.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err?.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier' });
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
};
