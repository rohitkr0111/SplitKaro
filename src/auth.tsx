import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isCloudConfigured } from './lib/supabase';
import { useStore } from './store';
import { parseAuthIdentifier, getUserIdentifier, getUserDisplayName } from './lib/auth-helpers';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';

interface AuthState {
  session: Session | null;
  user: User | null;
  identifier: string;
  displayName: string;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null,
  user: null,
  identifier: '',
  displayName: '',
  loading: true,
  signOut: async () => undefined,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const loadGroups = useStore((state) => state.loadGroups);
  const reset = useStore((state) => state.reset);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
      if (!nextSession) reset();
    });

    return () => subscription.subscription.unsubscribe();
  }, [reset]);

  useEffect(() => {
    if (!session || !supabase) return;
    const client = supabase;

    // Accept any pending group invitations for this user's email/phone
    void client.rpc('accept_group_invitations').then(() => loadGroups(), () => loadGroups());

    // Live sync
    const channel = client.channel(`splitkaro-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'advances' }, () => void loadGroups())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, () => void loadGroups())
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [session, loadGroups]);

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
  };

  const user = session?.user ?? null;
  const identifier = getUserIdentifier(user);
  const displayName = getUserDisplayName(user);

  return (
    <AuthContext.Provider value={{ session, user, identifier, displayName, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function SignIn() {
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'error' | 'success'>('error');
  const [busy, setBusy] = useState(false);

  if (!isCloudConfigured || !supabase) return <SetupRequired />;
  const client = supabase;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage('');

    if (mode === 'sign-up' && !name.trim()) {
      setMessageType('error');
      setMessage('Please enter your full name.');
      return;
    }

    const parsed = parseAuthIdentifier(identifier);
    if (!parsed) {
      setMessageType('error');
      setMessage('Please enter a valid email address or mobile number.');
      return;
    }

    if (password.length < 6) {
      setMessageType('error');
      setMessage('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);

    if (mode === 'sign-up') {
      const result = await client.auth.signUp({
        email: parsed.authEmail,
        password,
        options: {
          data: {
            full_name: name.trim(),
            identifier: parsed.rawIdentifier,
            identifier_type: parsed.type,
            phone: parsed.type === 'phone' ? parsed.rawIdentifier : undefined,
          },
        },
      });
      setBusy(false);

      if (result.error) {
        setMessageType('error');
        setMessage(result.error.message);
      } else if (!result.data.session) {
        setMessageType('success');
        setMessage('Account created. If confirmation is enabled in your project, check your email, or turn off "Confirm email" in Supabase to sign in instantly.');
      }
    } else {
      const result = await client.auth.signInWithPassword({
        email: parsed.authEmail,
        password,
      });
      setBusy(false);

      if (result.error) {
        setMessageType('error');
        if (result.error.message.toLowerCase().includes('invalid login credentials')) {
          setMessage('Incorrect email/phone or password. Please verify and try again.');
        } else {
          setMessage(result.error.message);
        }
      }
    }
  };

  return (
    <main className="min-h-screen bg-[#F9FAFB] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Brand header */}
        <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="SplitKaro Expense Tracker"
            className="h-28 w-auto mx-auto mb-2 object-contain"
          />
          <p className="text-xs text-gray-500">
            {mode === 'sign-in'
              ? 'Sign in to access your shared groups and balances'
              : 'Create an account with email or mobile number'}
          </p>
        </div>

        {/* Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          {/* Segmented control */}
          <div className="flex bg-gray-100 p-1 rounded-lg mb-5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setMode('sign-in'); setMessage(''); }}
              className={`flex-1 py-1.5 rounded-md transition-all ${mode === 'sign-in' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('sign-up'); setMessage(''); }}
              className={`flex-1 py-1.5 rounded-md transition-all ${mode === 'sign-up' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'sign-up' && (
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Email or Mobile Number
              </label>
              <input
                required
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 9876543210"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none transition-colors"
              />
              <span className="text-[11px] text-gray-400 mt-1 block">
                No SMS verification needed.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={6}
                  autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 pr-9 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {message && (
              <div
                className={`p-3 rounded-lg text-xs flex items-start gap-2 ${messageType === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
              >
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#1CC29F] hover:bg-[#159C7E] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              {busy ? 'Please wait…' : mode === 'sign-in' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>

        {/* Footer info */}
        <p className="text-center text-[11px] text-gray-400 mt-6">
          Shared group expense tracking for trips, flats, and events.
        </p>
      </div>
    </main>
  );
}

function SetupRequired() {
  return (
    <main className="min-h-screen bg-[#F9FAFB] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-xl p-6 text-center">
        <h1 className="text-base font-bold text-gray-900 mb-1">Configuration Needed</h1>
        <p className="text-xs text-gray-500 mb-4">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your environment file.
        </p>
      </div>
    </main>
  );
}
