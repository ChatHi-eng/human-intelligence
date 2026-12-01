// Supabase Edge Function, notify-application
//
// Receives a Supabase Database Webhook POST whenever a row in expert_profiles
// is inserted or updated (trigger created by migration 0010). Two jobs:
//   1. INSERT → email the owner that a new expert application arrived.
//   2. UPDATE where status changed to 'approved' → email the applicant a
//      short welcome.
// Emails go out through the Resend API. The request is authenticated by a
// shared secret header (x-webhook-secret) that the migration-0010 trigger
// sends, not by a JWT.
//
// Secrets required (Supabase → Edge Functions → Secrets):
//   RESEND_API_KEY         , re_... (Resend → API Keys)
//   WEBHOOK_SECRET         , any long random string; must be the exact same
//                             value pasted into migration 0010
//   APPLICATION_ALERT_EMAIL, optional; where new-application alerts go
//                             (default info@palamapp.com)
//   SUPABASE_SERVICE_ROLE_KEY (auto-provided by Supabase)
//
// Deploy via the Supabase dashboard: Edge Functions → New Function → paste this.
// IMPORTANT: when creating the function in the dashboard, toggle OFF "Verify JWT".
// The database trigger doesn't send a Supabase auth header; the request is
// authenticated by x-webhook-secret instead.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

type ExpertProfileRow = {
  profile_id: string;
  industry_id: string;
  headline: string;
  hourly_rate_cents: number;
  years_experience: number;
  status: string;
  linkedin_url: string | null;
  how_i_can_help: string | null;
  // Application v3 (migration 0017) and the review-only pitch (0011).
  industry_custom?: string | null;
  current_title?: string | null;
  current_company?: string | null;
  topics?: string[] | null;
  application_goal?: string | null;
};

// Shape of the payload supabase_functions.http_request POSTs for row events.
type WebhookPayload = {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  schema: string;
  record: ExpertProfileRow | null;
  old_record: ExpertProfileRow | null;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

// Applicant-written fields (headline, how_i_can_help, …) go into email HTML.
const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Resend failures are non-fatal by design: log and move on, so the response is
// always a quick 200 and the webhook never retries forever over a bad send.
const sendEmail = async (
  resendKey: string,
  payload: { from: string; to: string; subject: string; html: string },
) => {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error('Resend error', res.status, await res.text());
    }
  } catch (err) {
    console.error('Resend request failed', err);
  }
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const webhookSecret = Deno.env.get('WEBHOOK_SECRET');
  const alertEmail = Deno.env.get('APPLICATION_ALERT_EMAIL') ?? 'info@palamapp.com';
  // Same sender convention as lifecycle-emails: once the domain is verified
  // in Resend, the PALAM_SENDER secret wins; the test sender is the fallback.
  const palamSender = Deno.env.get('PALAM_SENDER') ?? 'Palam <onboarding@resend.dev>';
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!resendKey || !webhookSecret || !supabaseUrl || !serviceKey) {
    return json({ error: 'Missing server config' }, 500);
  }

  // The migration-0010 trigger sends this header; nothing else knows the value.
  if (req.headers.get('x-webhook-secret') !== webhookSecret) {
    return json({ error: 'Forbidden' }, 401);
  }

  let payload: WebhookPayload;
  try {
    payload = (await req.json()) as WebhookPayload;
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const record = payload.record;
  if (payload.table !== 'expert_profiles' || !record) {
    return json({ ok: true, skipped: true });
  }

  const newApplication = payload.type === 'INSERT';
  const justApproved =
    payload.type === 'UPDATE' &&
    record.status === 'approved' &&
    payload.old_record?.status !== 'approved';
  const justRejected =
    payload.type === 'UPDATE' &&
    record.status === 'rejected' &&
    payload.old_record?.status !== 'rejected';
  if (!newApplication && !justApproved && !justRejected) {
    return json({ ok: true, skipped: true });
  }

  // Service-role client: auth.users isn't readable any other way, and no user
  // is signed in for webhook traffic.
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: userError } = await admin.auth.admin.getUserById(
    record.profile_id,
  );
  if (userError) console.error('auth.users lookup failed', userError.message);
  const applicantEmail = userData?.user?.email ?? null;

  if (newApplication) {
    const field = record.industry_custom?.trim()
      ? `${record.industry_custom.trim()} (typed in)`
      : record.industry_id;
    const role = [record.current_title, record.current_company]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(' at ');
    const rows: [string, string][] = [
      ['Headline', escapeHtml(record.headline)],
      ['Field', escapeHtml(field)],
      ['Current role', role ? escapeHtml(role) : 'Not provided'],
      // hourly_rate_cents is nullable since migration 0011 ("I'll decide later").
      [
        'Session price',
        record.hourly_rate_cents == null
          ? 'Deciding later'
          : `$${(record.hourly_rate_cents / 100).toFixed(2)} per 30-minute session`,
      ],
      ['Experience', `${record.years_experience} years`],
      ['LinkedIn', record.linkedin_url ? escapeHtml(record.linkedin_url) : 'Not provided'],
    ];
    if (record.topics && record.topics.length > 0) {
      rows.push(['Topics', escapeHtml(record.topics.join(', '))]);
    }
    if (record.application_goal) {
      rows.push(['Expertise they offer (their pitch)', escapeHtml(record.application_goal)]);
    }
    if (record.how_i_can_help) {
      rows.push(['Profile bio', escapeHtml(record.how_i_can_help)]);
    }
    rows.push(['Applicant email', applicantEmail ? escapeHtml(applicantEmail) : 'unknown']);

    await sendEmail(resendKey, {
      from: palamSender,
      to: alertEmail,
      subject: `New expert application: ${record.headline}`,
      html: [
        '<h2>New expert application</h2>',
        ...rows.map(([label, value]) => `<p><strong>${label}:</strong> ${value}</p>`),
        '<p>Review: Supabase → Table Editor → expert_profiles → status</p>',
      ].join('\n'),
    });
  }

  if (justApproved && applicantEmail) {
    // NOTE: Resend's test sender (onboarding@resend.dev) can only deliver to
    // the Resend account owner's own address. This welcome reaches real
    // applicants only after the owner verifies a domain in Resend and the
    // `from` below moves to that domain. Until then, sends to anyone else
    // fail, which is fine: sendEmail logs the error and we still return 200.
    await sendEmail(resendKey, {
      from: palamSender,
      to: applicantEmail,
      subject: "You're on Palam",
      html: [
        '<p>Hi,</p>',
        "<p>Good news: a human read your application and said yes. You're on Palam.</p>",
        '<p>Open the app and head to <strong>Studio</strong> to set your weekly availability and connect payouts. Once that’s done, your profile is live.</p>',
        '<p>Welcome aboard,<br>Palam</p>',
      ].join('\n'),
    });
  }

  if (justRejected && applicantEmail) {
    await sendEmail(resendKey, {
      from: palamSender,
      to: applicantEmail,
      subject: 'About your Palam application',
      html: [
        '<p>Hi,</p>',
        '<p>Thank you for applying to be an expert on Palam. A person on our team read your application, and we are not able to approve it this time.</p>',
        '<p>If you think we missed something, or your situation changes, write to <a href="mailto:info@palamapp.com">info@palamapp.com</a> and a person will take another look.</p>',
        '<p>Thanks again for your interest,<br>Palam</p>',
      ].join(''),
    });
  }

  return json({ ok: true });
});
