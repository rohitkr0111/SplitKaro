import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isCloudConfigured } from './lib/supabase';
import { useStore } from './store';
import { parseAuthIdentifier, getUserIdentifier, getUserDisplayName } from './lib/auth-helpers';
import { Brand } from './components/Brand';
import { ArrowLeft, ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';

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

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') window.history.replaceState(null, '', '/');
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

export function SignIn({ startAtLogin = false }: { startAtLogin?: boolean }) {
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'error' | 'success'>('error');
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState(!startAtLogin);
  const enter = (next: typeof mode) => {
    setMode(next);
    setWelcome(false);
    setShowPassword(false);
    setMessage('');
  };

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
        setMessage('Account created. Please check your email for a confirmation link.');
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

  if (welcome) {
    return (
      <main className="intro">
        <div className="intro-scene">
          <div className="intro-copy">
            <Brand />
            <h1>Take control<br />of your spending</h1>
            <p>Split bills with friends.<br />Track what you spend.</p>
          </div>
        </div>
        <div className="intro-actions">
          <div className="intro-wide"><Brand /><h2>One place for shared bills and personal spending.</h2></div>
          <button className="sk-primary" onClick={() => enter('sign-up')}>Get Started <ArrowRight size={19} /></button>
          <p>Already have an account? <button onClick={() => enter('sign-in')}>Sign In</button></p>
        </div>
      </main>
    );
  }

  const joining = mode === 'sign-up';
  return (
    <main className="auth-screen">
      <div className="auth-box">
        <div className="auth-top">
          <button className="sk-icon" aria-label="Back to welcome" onClick={() => setWelcome(true)}><ArrowLeft /></button>
          <Brand />
        </div>
        <h1>{joining ? 'Create your account' : 'Welcome back'}</h1>
        <p>{joining ? 'Start tracking personal and shared expenses.' : 'Sign in to see your groups and expenses.'}</p>
        <div className="segmented">
          <button aria-pressed={!joining} onClick={() => enter('sign-in')}>Sign In</button>
          <button aria-pressed={joining} onClick={() => enter('sign-up')}>Create Account</button>
        </div>
        <form onSubmit={submit} className="sk-form">
          {joining && <label>Full name
            <input required type="text" autoComplete="name" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
          </label>}
          <label>Email or mobile number
            <input required type="text" autoComplete="username" value={identifier}
              onChange={e => setIdentifier(e.target.value)} placeholder="name@example.com or 9876543210" />
          </label>
          <div className="password-field">
            <label>Password
              <input required type={showPassword ? 'text' : 'password'} minLength={6}
                autoComplete={joining ? 'new-password' : 'current-password'}
                placeholder="At least 6 characters" value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <button className="sk-icon" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {message && <div role="alert" className={'auth-message ' + messageType}><AlertCircle size={17} /> {message}</div>}
          <button type="submit" className="sk-primary" disabled={busy}>
            {busy ? 'Please wait…' : joining ? 'Create Account' : 'Sign In'} <ArrowRight size={18} />
          </button>
        </form>
        <div className="account-links"><a href="/privacy">Privacy policy</a><a href="/delete-account">Delete account</a></div>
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
