import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), 'VITE_');
const key = env.VITE_SUPABASE_ANON_KEY || '';
let publicKey = key.startsWith('sb_publishable_');
if (!publicKey && key.split('.').length === 3) {
  try {
    publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon';
  } catch { /* Invalid token: reject below without logging it. */ }
}
if (!publicKey || !/^https:\/\/[a-z0-9.-]+\/?$/i.test(env.VITE_SUPABASE_URL || '') ||
    Object.values(env).some(v => v.startsWith('sb_secret_'))) {
  throw Error('Use an HTTPS Supabase project URL and only a public anon or publishable key.');
}
