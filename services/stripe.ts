// Stripe: hosted Checkout through Supabase Edge Functions.
//
// On the web Stripe opens in the same tab and returns to the web app. In the
// phone app it opens in the system's sign-in style browser. When the person
// finishes, Stripe sends that browser to palamapp.com's hand-off page
// (docs/404.html), which redirects to palam://..., and that closes the
// browser and brings them back here.
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { capture } from './analytics';
import { getSupabase } from './supabase';

type BrowserResult = { type: 'cancel' | 'dismiss' | 'success' | 'unknown' };

// In a web browser Stripe opens in the same tab and sends the person back to
// this address when they finish. A popup is not safe here: the link is only
// known after a round trip to the server, and by then phone browsers refuse
// to open a new window.
const webReturnBase = (): string | undefined =>
  Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : undefined;

// Leaves for Stripe in the same tab. The page unloads, so this normally never
// resolves. If the person comes back with the browser's Back button and the
// page is restored as it was left, that counts as closing Stripe.
const leaveForStripe = (url: string): Promise<BrowserResult> =>
  new Promise((resolve) => {
    window.addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) resolve({ type: 'dismiss' });
      },
      { once: true },
    );
    window.location.assign(url);
  });

// Where the hand-off page sends the phone app. Anything starting with this
// closes the browser.
const APP_RETURN = 'palam://';

const openStripe = async (url: string): Promise<BrowserResult> => {
  if (Platform.OS === 'web') return leaveForStripe(url);
  const result = await WebBrowser.openAuthSessionAsync(url, APP_RETURN, {
    showInRecents: true,
  });
  // Back through the hand-off page: the address says how it went.
  if (result.type === 'success') {
    return { type: /[?&]stripe=cancel/.test(result.url) ? 'cancel' : 'success' };
  }
  // The browser was closed by hand. That says nothing about whether they
  // paid, so it is never reported as "cancelled": the booking screen checks.
  return { type: 'dismiss' };
};

export type CheckoutSession = {
  sessionId: string;
  sessionUrl: string;
};

export const stripePublishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? null;

/**
 * Calls the Supabase Edge Function `create-checkout-session` to mint a Stripe
 * Checkout Session for the given booking. Returns the URL to open.
 */
export const createCheckoutSession = async (bookingId: string): Promise<CheckoutSession> => {
  const sb = getSupabase();
  if (!sb) throw new Error('Supabase is not configured');
  const { data, error } = await sb.functions.invoke<CheckoutSession>('create-checkout-session', {
    body: { bookingId, returnBase: webReturnBase() },
  });
  if (error) throw error;
  if (!data || !data.sessionUrl) throw new Error('No checkout session returned');
  return data;
};

/**
 * Opens the Checkout URL: an in-app browser on a phone, the same tab on the
 * web. Resolves when the browser is dismissed — does NOT mean payment
 * succeeded. Real payment confirmation comes from the Stripe webhook hitting
 * our backend, which updates booking.payment_status. The client polls via
 * TanStack Query.
 */
export const openCheckout = (sessionUrl: string): Promise<BrowserResult> => openStripe(sessionUrl);

// ---------- Stripe Connect (expert payouts) ----------

export type ConnectOnboarding = {
  accountId: string;
  onboardingUrl: string;
};

export const createConnectOnboardingLink = async (): Promise<ConnectOnboarding> => {
  const sb = getSupabase();
  if (!sb) throw new Error('Supabase is not configured');
  const { data, error } = await sb.functions.invoke<ConnectOnboarding>(
    'create-connect-account',
    { body: { returnBase: webReturnBase() } },
  );
  if (error) throw error;
  if (!data || !data.onboardingUrl) throw new Error('No onboarding URL returned');
  return data;
};

export const openConnectOnboarding = (onboardingUrl: string): Promise<BrowserResult> =>
  openStripe(onboardingUrl);

export type ConnectStatus = {
  accountId: string | null;
  payoutsEnabled: boolean;
  chargesEnabled: boolean;
  detailsSubmitted: boolean;
  missingRequirements?: string[];
  status:
    | 'not-started'
    | 'onboarding-incomplete'
    | 'pending-verification'
    | 'action-required'
    | 'ready';
};

/**
 * Actively pulls the expert's Stripe Connect account state and updates our DB.
 * Complements the account.updated webhook — safe to call any time and doesn't
 * depend on the webhook config being correct.
 */
export const syncConnectStatus = async (): Promise<ConnectStatus> => {
  const sb = getSupabase();
  if (!sb) throw new Error('Supabase is not configured');
  const { data, error } = await sb.functions.invoke<ConnectStatus>('sync-connect-status', {
    body: {},
  });
  if (error) throw error;
  if (!data) throw new Error('No status returned');
  // Single choke point: every path that learns payouts are live goes
  // through this sync (post-onboarding return and manual refresh alike).
  if (data.status === 'ready') capture('payout_onboarding_ready');
  return data;
};

// ---------- Refunds ----------

export type RefundResult = {
  refundId: string;
  status: 'pending' | 'succeeded' | 'failed' | 'requires_action' | 'canceled' | string;
};

export const refundBooking = async (
  bookingId: string,
  reason?: string,
): Promise<RefundResult> => {
  const sb = getSupabase();
  if (!sb) throw new Error('Supabase is not configured');
  const { data, error } = await sb.functions.invoke<RefundResult>('refund-booking', {
    body: { bookingId, reason },
  });
  if (error) throw error;
  if (!data) throw new Error('No refund result returned');
  return data;
};
