import type { User } from '@supabase/supabase-js';

export interface NormalizedAuthIdentifier {
  /** The email representation used for Supabase Auth */
  authEmail: string;
  /** Display identifier (clean email or formatted phone) */
  rawIdentifier: string;
  /** Whether the user entered an email or phone number */
  type: 'email' | 'phone';
}

/**
 * Validates and converts an email or phone number into a format compatible with Supabase Auth.
 * If input is an email, it is sanitized and used directly.
 * If input is a phone number, it is converted to a virtual email domain (without needing Twilio / SMS provider).
 */
export function parseAuthIdentifier(input: string): NormalizedAuthIdentifier | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Check if it's an email address
  if (trimmed.includes('@')) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return null;
    const lower = trimmed.toLowerCase();
    return {
      authEmail: lower,
      rawIdentifier: lower,
      type: 'email',
    };
  }

  // Treat as phone number
  // Allow leading '+' and strip spaces, dashes, brackets
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return null;
  }

  const rawIdentifier = trimmed.startsWith('+') ? `+${digits}` : digits;
  // Deterministic virtual email for Supabase Auth, completely bypassing external SMS/Twilio
  const authEmail = `${digits}@phone.splitkaro.local`;

  return {
    authEmail,
    rawIdentifier,
    type: 'phone',
  };
}

/**
 * Checks if a string is a valid email or phone number.
 */
export function isValidIdentifier(input: string): boolean {
  return parseAuthIdentifier(input) !== null;
}

/**
 * Extracts a friendly display identifier (e.g. user@gmail.com or +919876543210) from a Supabase User.
 */
export function getUserIdentifier(user?: User | null): string {
  if (!user) return '';
  const meta = user.user_metadata || {};
  if (meta.identifier) return meta.identifier;
  if (user.email && !user.email.endsWith('@phone.splitkaro.local')) {
    return user.email;
  }
  if (meta.phone) return meta.phone;
  if (user.phone) return user.phone;
  return user.email || '';
}

/**
 * Extracts the user's name or a fallback display name.
 */
export function getUserDisplayName(user?: User | null): string {
  if (!user) return 'You';
  const meta = user.user_metadata || {};
  return meta.full_name || meta.name || getUserIdentifier(user) || 'User';
}

/**
 * Determines whether a member's identifier matches the logged in user.
 */
export function doesMemberMatchUser(memberIdOrPhone: string, user?: User | null): boolean {
  if (!user || !memberIdOrPhone) return false;
  const mClean = memberIdOrPhone.trim().toLowerCase();
  const mDigits = memberIdOrPhone.replace(/\D/g, '');

  const userIdent = getUserIdentifier(user).toLowerCase();
  const userEmail = (user.email || '').toLowerCase();
  const userPhone = (user.phone || user.user_metadata?.phone || '').replace(/\D/g, '');
  const userIdentDigits = userIdent.replace(/\D/g, '');

  if (mClean === userIdent) return true;
  if (userEmail && mClean === userEmail) return true;
  if (mDigits && userPhone && mDigits === userPhone) return true;
  if (mDigits && userIdentDigits && mDigits.length >= 7 && mDigits === userIdentDigits) return true;

  return false;
}
