import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, isCloudConfigured } from './lib/supabase';
import { useStore } from './store';

interface AuthState { session: Session | null; loading: boolean; signOut: () => Promise<void>; }
const AuthContext = createContext<AuthState>({ session: null, loading: true, signOut: async () => undefined });
export const useAuth = () => useContext(AuthContext);
const validPhone = (phone: string) => /^\+[1-9]\d{7,14}$/.test(phone);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const loadGroups = useStore((state) => state.loadGroups);
  const reset = useStore((state) => state.reset);
  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => { setSession(nextSession); setLoading(false); if (!nextSession) reset(); });
    return () => subscription.subscription.unsubscribe();
  }, [reset]);
  useEffect(() => {
    if (!session || !supabase) return;
    const client = supabase;
    void client.rpc('accept_group_invitations').then(() => loadGroups());
    const channel = client.channel(`splitkaro-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'advances' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, () => void loadGroups()).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [session, loadGroups]);
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); };
  return <AuthContext.Provider value={{ session, loading, signOut }}>{children}</AuthContext.Provider>;
}

export function SignIn() {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in'); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  if (!isCloudConfigured || !supabase) return <SetupRequired />;
  const client = supabase;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); const normalizedPhone = phone.replace(/[\s()-]/g, '');
    if (!validPhone(normalizedPhone)) { setMessage('Enter a valid mobile number with country code, for example +919876543210.'); return; }
    if (password.length < 6) { setMessage('Password must be at least 6 characters.'); return; }
    setBusy(true); setMessage('');
    const result = mode === 'sign-up'
      ? await client.auth.signUp({ phone: normalizedPhone, password, options: { data: { full_name: name.trim() } } })
      : await client.auth.signInWithPassword({ phone: normalizedPhone, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === 'sign-up' && !result.data.session) setMessage('Account created. Enable no phone confirmation in Supabase, then sign in.');
  };
  return <main className="min-h-screen bg-slate-50 grid place-items-center p-4"><form onSubmit={submit} className="w-full max-w-sm card p-7 space-y-4"><div className="text-center mb-5"><div className="text-4xl mb-2">💸</div><h1 className="text-2xl font-bold">SplitKaro</h1><p className="text-sm text-gray-500 mt-1">{mode === 'sign-in' ? 'Sign in with your mobile number and password.' : 'Create an account to share expenses across devices.'}</p></div>{mode === 'sign-up' && <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" className="w-full px-4 py-3 rounded-xl border border-gray-200" />}<input required type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Mobile number, e.g. +919876543210" className="w-full px-4 py-3 rounded-xl border border-gray-200" /><input required type="password" minLength={6} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password (6+ characters)" className="w-full px-4 py-3 rounded-xl border border-gray-200" />{message && <p className="text-sm text-center text-red-600">{message}</p>}<button disabled={busy} className="btn-primary w-full disabled:opacity-60">{busy ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}</button><button type="button" onClick={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setMessage(''); }} className="w-full text-sm text-green-700 font-semibold">{mode === 'sign-in' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button></form></main>;
}

function SetupRequired() { return <main className="min-h-screen bg-slate-50 grid place-items-center p-4"><div className="w-full max-w-lg card p-7 text-center"><div className="text-4xl mb-3">⚙️</div><h1 className="text-xl font-bold text-gray-900">Cloud sync needs configuration</h1><p className="mt-2 text-gray-500 text-sm">Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your local environment, then restart the app.</p></div></main>; }
