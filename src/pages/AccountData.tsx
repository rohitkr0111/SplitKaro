import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SignIn, useAuth } from '../auth';
import { supabase } from '../lib/supabase';
import { personalStorageKey } from '../lib/personalExpenses';

const contact = import.meta.env.VITE_SUPPORT_EMAIL?.trim();

function Back() {
  const { user } = useAuth();
  return user
    ? <Link to="/profile"><ArrowLeft size={18} /> Profile</Link>
    : <a href="/"><ArrowLeft size={18} /> SplitKaro</a>;
}

export function Privacy() {
  return <article className="sk-page account-data">
    <Back />
    <h1>SplitKaro privacy policy</h1>
    <p>Updated 19 December 2026</p>
    <h2>Account and sign-in</h2>
    <p>SplitKaro uses Supabase to authenticate you and store your name, account ID, email address or mobile number, and group records. Your password goes to Supabase Auth. The app saves your session on your device to keep you signed in.</p>
    <h2>Shared expenses</h2>
    <p>Member names, contact identifiers, group details, amounts, participants, dates, categories, notes, advances and settlements help members split expenses. Other members of your group can see its records, including member contact details. Only add people who expect an invitation. Do not enter bank passwords, card details or PINs.</p>
    <h2>Personal expenses</h2>
    <p>Private entries are not part of a group. They are stored for your account in Supabase when available. If personal sync is not set up, they stay in local app storage and may sync later. Signing out does not erase these local entries. Clear app storage to remove them from a device, noting this also removes any unsynced purchases for other accounts there.</p>
    <h2>Sharing and security</h2>
    <p>Connections to Supabase use HTTPS. The service may process IP addresses and technical logs for authentication, operation and security. SplitKaro does not sell your data or display ads. When you choose to copy, download or share a report, its contents may leave the app. Your chosen recipients and services control their copies.</p>
    <h2>Retention and deletion</h2>
    <p>Account data stays until you remove it or your account deletion is processed. Group records may be removed by group owners. You can request deletion of your account and associated data from the app or the same page in a web browser. See below for the impact on shared groups and device storage.</p>
    <a href="/delete-account">Request account deletion</a>
    {contact && <><h2>Privacy questions</h2><a href={'mailto:' + contact}>{contact}</a></>}
  </article>;
}

export function DeleteAccount() {
  const { user, identifier } = useAuth();
  const [login, setLogin] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [localError, setLocalError] = useState(false);
  const requested = submitted || Boolean(user?.user_metadata?.splitkaro_deletion_requested_at);

  // This flag is a request for review, never authorization to delete any account.
  async function request() {
    if (!user || !supabase || !confirmed || busy || requested) return;
    setBusy(true);
    setError(false);
    try {
      const stamp = new Date().toISOString();
      const { data, error } = await supabase.auth.updateUser({
        data: { splitkaro_deletion_requested_at: stamp },
      });
      if (error || data.user?.id !== user.id || data.user.user_metadata.splitkaro_deletion_requested_at !== stamp) {
        throw new Error('Request not confirmed');
      }
      setSubmitted(true);
      try { window.localStorage.removeItem(personalStorageKey(user.id)); }
      catch { setLocalError(true); }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!user && login) return <SignIn startAtLogin />;
  return <article className="sk-page account-data">
    <Back />
    <h1>Delete your SplitKaro account</h1>
    <p>Sign in and confirm your request here. You can do this in a web browser without installing the app. Requests are reviewed by the account administrator; submitting one does not immediately delete your account.</p>
    <h2>What will be removed?</h2>
    <p>After verification, your login, profile and personal expenses will be deleted. Groups you created and their shared records will also be removed for all members. Save any receipts you need before requesting deletion.</p>
    <p>In other groups, your identifying details must be removed from shared records. Other members’ copies of exported files are outside SplitKaro’s control.</p>
    <p>Submitting removes unsynced personal entries for this account on this device. Clear the app’s local storage separately on other devices.</p>
    {!user ? <button className="sk-primary" onClick={() => setLogin(true)}>Sign in to request deletion</button>
      : requested ? <div role="status" className="sk-notice">Deletion requested. Your account is pending review, not yet deleted. Avoid adding new entries while you wait.
        {localError && ' This device could not remove local entries. Clear them in Android app settings.'}</div>
      : <>
        <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I understand the impact on my groups and unsynced purchases. Request deletion for <strong>{identifier}</strong>.</label>
        <button className="sk-primary" disabled={!confirmed || busy} onClick={request}>{busy ? 'Submitting…' : 'Request account deletion'}</button>
        {error && <div role="alert" className="sk-notice">Could not confirm your request. Please check your connection and try again.</div>}
      </>}
    {contact && <p>Can’t sign in? <a href={'mailto:' + contact + '?subject=SplitKaro%20account%20deletion'}>Contact support</a> with your account identifier. Never send a password or OTP.</p>}
    <a href="/privacy">Privacy policy</a>
  </article>;
}
