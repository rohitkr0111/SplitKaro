import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Undefined until the project has been connected to a Supabase project. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null;
export const isCloudConfigured = Boolean(supabase);
