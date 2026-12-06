import os from 'os';
import dotenv from 'dotenv';

dotenv.config();

const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

/** Finds the best local LAN IPv4 address (preferring Wi-Fi/LAN over VirtualBox 192.168.56.x). */
function detectLanIp() {
  const ifaces = os.networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(ifaces)) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      let score = 10;
      if (/wi-?fi|wlan/i.test(name)) score += 20;
      if (/vbox|virtual|vmware|vethernet|docker|wsl/i.test(name) || a.address.startsWith('192.168.56.')) score -= 20;
      candidates.push({ address: a.address, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || null;
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: required('MONGO_URI', 'mongodb://127.0.0.1:27017/merotable'),
  jwtSecret: required('JWT_SECRET', process.env.NODE_ENV === 'production' ? undefined : 'dev_only_secret_change_me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  googleClientId: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
  superAdminEmail: String(process.env.SUPERADMIN_EMAIL || '').toLowerCase().trim(),
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
};

export const primaryClientUrl = env.clientUrls[0];

/**
 * URL embedded inside generated table QR codes.
 * In development, replaces `localhost` with this machine's LAN IP so scanning a QR with a phone on the same Wi-Fi opens the food menu directly.
 */
export const qrClientUrl = (() => {
  if (env.nodeEnv === 'production') return primaryClientUrl;
  try {
    const u = new URL(primaryClientUrl);
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') {
      const lanIp = detectLanIp();
      if (lanIp) {
        u.hostname = lanIp;
        return u.toString().replace(/\/$/, '');
      }
    }
  } catch {
    // fall back to primaryClientUrl
  }
  return primaryClientUrl;
})();

const LAN_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

/** CORS origin validator: strict allowlist in production; also permits local LAN phone access in dev. */
export const corsOrigin = (origin, cb) => {
  if (!origin) return cb(null, true);
  if (env.clientUrls.includes(origin)) return cb(null, true);
  if (env.nodeEnv !== 'production' && LAN_ORIGIN.test(origin)) return cb(null, true);
  cb(null, false);
};
