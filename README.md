# Human Intelligence

A marketplace for paid, real-human expert advice — by video or phone. Think TaskRabbit meets AirBnB Experiences, but for expertise (lawyers, therapists, coders, designers, tradesmen, etc.).

**Product thesis.** As AI floods the internet with synthetic content and displaces experienced workers, there's a growing market for paid, real-human guidance.

The app talks to a real Supabase backend (auth + Postgres) — no mock data anywhere. Stripe and Daily.co are still stubbed (they need a dev build, scheduled next). Discover/dashboard/earnings show empty-state UX until real users sign up and create profiles.

## Stack

- **Expo SDK 54** + **expo-router v6** (file-based routing, TypeScript strict mode)
- **Zustand** for global state (auth)
- **TanStack Query v5** for server cache (real Supabase queries)
- **Supabase** (`@supabase/supabase-js`) — Postgres + auth + RLS. SQL schema lives in `supabase/migrations/`. Magic-link sign-in via PKCE flow.
- **Stripe** (`@stripe/stripe-react-native`) — stubbed; **not yet installed** (needs a dev build)
- **Daily.co** for video — stubbed; **not yet installed** (needs a dev build). Chosen over Twilio because Twilio Programmable Video was sunset for new customers in Dec 2024.
- **react-native-calendars** for the scheduling UI
- **react-native-gifted-charts** for the earnings chart (chosen over `victory-native` which now requires Skia)
- **expo-calendar** + **expo-notifications** for device calendar events and reminders
- ESLint (`expo lint`) + Prettier

## Folder structure

```
my-app/
├── app/                          # expo-router screens — each file = one route
│   ├── (auth)/                   # login / signup / onboarding
│   ├── (tabs)/                   # main customer tabs
│   │   ├── index.tsx             # Discover (search)
│   │   ├── bookings.tsx          # My bookings
│   │   ├── messages.tsx          # Threads with experts
│   │   └── profile.tsx           # Account
│   ├── (expert)/                 # expert-only tabs
│   │   ├── dashboard.tsx         # Earnings + today's schedule
│   │   ├── calendar.tsx          # Availability + bookings
│   │   └── earnings.tsx          # Daily / weekly / monthly + chart
│   ├── expert/[id].tsx           # Public expert profile + booking flow
│   ├── booking/[id].tsx          # Booking detail + (stubbed) call screen
│   └── _layout.tsx               # Root layout + providers
├── components/                   # Reusable UI
│   ├── ui/                       # Primitives (Button, Card, Avatar, RatingStars, Screen, …)
│   ├── expert/                   # ExpertCard, ExpertList, CredentialBadge
│   ├── booking/                  # BookingCard, TimeSlotPicker, PaymentSheet
│   └── call/                     # CallControls, VideoTile, CallTimer
├── hooks/                        # useAuth, useExperts, useBookings, useEarnings
├── services/                     # API/3rd-party wrappers (UI never imports SDKs directly)
│   ├── supabase.ts               # Client + auth helpers
│   ├── api.ts                    # CRUD functions for profiles/experts/bookings/reviews
│   ├── stripe.ts                 # Stub — real SDK comes with dev build
│   ├── video.ts                  # Daily.co stub — real SDK comes with dev build
│   ├── calendar.ts               # expo-calendar + Google Calendar sync stub
│   └── notifications.ts          # local booking reminders (emails are server-side — see Lifecycle emails)
├── supabase/
│   └── migrations/               # SQL schema — paste 0001_initial_schema.sql in Supabase SQL editor
├── store/                        # Zustand stores (authStore, bookingStore)
├── types/                        # Shared TypeScript types
├── constants/                    # theme.ts (colors/spacing/radius/typography), industries.ts
├── lib/                          # Pure helpers (date, format, mockData)
└── assets/                       # Images, icons, fonts
```

## Running

You'll need Node 20+. If `node` isn't on PATH (Windows), add `C:\Program Files\nodejs`.

```bash
npm install
npx expo start
```

Then scan the QR code with the **Expo Go** app on your phone, or press `i` / `a` to open the iOS / Android simulator.

### Expo Go vs dev build

The session-one scaffold deliberately runs in **Expo Go** with these features stubbed (because their SDKs require a development build):

- `@stripe/stripe-react-native` — payment UI is stubbed in `services/stripe.ts`
- `@daily-co/react-native-daily-js` — video call screen is stubbed in `services/video.ts` + `components/call/*`
- `expo-calendar` and remote push via `expo-notifications` — fall back to no-ops in Expo Go

When we wire up real keys, the plan is to switch to an EAS development build (`eas build --profile development`) so the native modules can load. Until then, all four stubs preserve the API surface so swapping them out is a one-file change per service.

## Environment

Copy `.env.example` to `.env` and fill in. The app reads `EXPO_PUBLIC_*` vars via `process.env`.

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=
EXPO_PUBLIC_DAILY_DOMAIN=
EXPO_PUBLIC_POSTHOG_API_KEY=
EXPO_PUBLIC_POSTHOG_HOST=
```

`.env` is gitignored. Never put secret (server-side) Stripe or Supabase keys in the app.

### Analytics (PostHog)

Product analytics run through [PostHog](https://posthog.com) (free tier is plenty). Everything
funnels through `services/analytics.ts` — a thin wrapper that is a **silent no-op when no key is
set**, so dev, CI and keyless builds work unchanged.

**Setup (one time):**

1. Create a (free) project at [us.posthog.com](https://us.posthog.com) → sign up → new project "Palam".
2. Copy the **Project API key** (starts with `phc_`, safe to ship in the app) from
   _Settings → Project → Project API key_.
3. Paste it as `EXPO_PUBLIC_POSTHOG_API_KEY` in `.env` (local) **and** in all three
   `build.*.env` blocks of `eas.json` (they currently hold an empty `""` placeholder).
   Leave `EXPO_PUBLIC_POSTHOG_HOST` as `https://us.i.posthog.com` unless you created an EU project.

Users are identified by their Supabase user id on sign-in and unlinked again on sign-out.
We never send emails or free-text content (pitches, messages, reviews) as event properties.
Automatic screen tracking is deliberately off (PostHog's navigation autocapture isn't verified
against expo-router v6) — the funnel below is the source of truth.

**Event dictionary:**

| Event                        | When it fires                                                   | Properties                                                  |
| ---------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| `sign_in_code_requested`     | Email OTP code sent                                             | —                                                           |
| `sign_in_completed`          | Code verified / magic link exchanged                            | `new_account` (OTP path only)                               |
| `signed_out`                 | User signs out (incl. account deletion)                         | —                                                           |
| `application_started`        | Expert wizard opened by a new applicant                         | —                                                           |
| `application_step_completed` | Each wizard "Next"                                              | `step_name`, `step_index`                                   |
| `application_submitted`      | Application saved                                               | `industry_id`, `has_resume`, `has_linkedin`, `rate_decided` |
| `application_cancelled`      | Cancel tapped on the wizard's first step                        | —                                                           |
| `availability_saved`         | Recurring weekly hours saved                                    | `window_count`                                              |
| `payout_onboarding_started`  | "Set up payouts via Stripe" tapped                              | —                                                           |
| `payout_onboarding_ready`    | Stripe Connect status sync returns `ready`                      | —                                                           |
| `expert_profile_viewed`      | Expert profile screen rendered                                  | `expert_id`                                                 |
| `booking_requested`          | Booking created + checkout opened (dormant until booking opens) | —                                                           |
| `booking_confirmed`          | Expert accepts a request                                        | —                                                           |
| `booking_cancelled`          | Booking cancelled or declined                                   | `by_customer`                                               |
| `no_show_reported`           | Either party reports a no-show                                  | —                                                           |

### Setting up Supabase (for real magic-link auth)

When `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` are empty, the app falls back to a **mock signin** so you can run it in Expo Go without a backend. To enable the real magic-link flow:

1. Create a project at [supabase.com](https://supabase.com/), then copy the URL and anon key from _Project Settings → API_ into `.env`.
2. In _Authentication → URL Configuration_, add this to **Redirect URLs**:
   - `myapp://auth-callback` — for production/dev builds (the `scheme` from `app.json`)
   - `exp://*/auth-callback` — for Expo Go testing (replace `*` with your local IP if Supabase requires exact match)
3. Restart `npx expo start --clear` so the new env vars are picked up.

Sign in by entering your email → tapping the link in the email on the same device → the app handles the redirect at `app/auth-callback.tsx` and exchanges the code for a session.

### Setting up Stripe (real payments via hosted Checkout)

The MVP flow opens **Stripe Checkout** (hosted page) in an in-app browser. The native PaymentSheet comes once we're on a dev build.

**1. Create a Stripe account.** [stripe.com](https://stripe.com) → sign up → activate test mode (top right toggle).

**2. Grab keys** from _Developers → API keys_:

- **Publishable key** (`pk_test_...`) — goes in `.env` as `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
- **Secret key** (`sk_test_...`) — stays out of `.env`; goes to Supabase as an Edge Function secret (next step).

**3. Apply schema migration `0005_stripe_columns.sql`** (Supabase → SQL Editor).

**4. Deploy the Edge Functions.** Supabase dashboard → **Edge Functions** → **Deploy a new function**:

- Name: `create-checkout-session` → paste contents of `supabase/functions/create-checkout-session/index.ts` → Deploy. Leave "Verify JWT" **ON**.
- Name: `stripe-webhook` → paste contents of `supabase/functions/stripe-webhook/index.ts` → Deploy. **Toggle "Verify JWT" OFF** (Stripe doesn't send a Supabase auth header; the webhook is authenticated by Stripe's signature instead).

**5. Set Edge Function secrets.** Supabase dashboard → **Edge Functions** → **Secrets** (or Project Settings → Edge Functions):

```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...  (filled in step 6)
APP_DEEP_LINK_RETURN_BASE=http://localhost:8081
```

**6. Configure the Stripe webhook endpoint.** Stripe dashboard → **Developers → Webhooks → Add endpoint**:

- Endpoint URL: `https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook`
- Events to send: `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`
- After creating, click into the endpoint → **Signing secret** → reveal → copy. Paste that as the value of `STRIPE_WEBHOOK_SECRET` in the Supabase secrets (back to step 5).

**7. Test.** Sign in → pick an expert → choose a slot → tap **Continue to payment** → use Stripe's test card `4242 4242 4242 4242`, any future expiry, any CVC. Stripe fires the webhook, the booking flips to `payment_status: captured`, and TanStack Query refetches so you see the update on the booking detail screen within ~30 seconds.

### Stripe Connect — expert payouts (`feat/stripe-complete`)

Once a basic Checkout payment works, the next layer makes payments actually flow to the expert (instead of sitting in the platform account).

**1. Apply schema migration `0006_stripe_connect.sql`** (Supabase → SQL Editor).

**2. Enable Connect in your Stripe dashboard.** Stripe dashboard → **Connect** (left sidebar) → **Get started**. Pick **Platform or marketplace**. Choose **Express** for account type. Fill in the platform profile (test mode is fine). No legal info required in test mode.

**3. Deploy three more Edge Functions** (same drill as before):

- `create-connect-account` (Verify JWT OFF) — from `supabase/functions/create-connect-account/index.ts`.
- `refund-booking` (Verify JWT OFF) — from `supabase/functions/refund-booking/index.ts`.
- `sync-connect-status` (Verify JWT OFF) — from `supabase/functions/sync-connect-status/index.ts`. Called on return from onboarding and via the "Refresh status" button, so the app doesn't depend on the `account.updated` webhook.

**4. Update the existing webhook to also receive `account.updated`.** Stripe dashboard → Developers → Webhooks → click your endpoint → **Add events** → tick `account.updated` and `account.application.authorized` (or just "all account events"). Save.

**5. Test.**

- As an expert, open the expert profile editor → scroll to **Payouts** → tap **Set up payouts via Stripe**.
- Stripe Connect Express onboarding opens in a browser tab. Fill in dummy info (Test mode → "Test mode bank account": routing `110000000`, account `000123456789`; the form is short). Finish.
- Webhook fires `account.updated` → `stripe_connect_payouts_enabled` flips to true on your expert profile.
- The next customer booking will automatically split: 85% to the expert's Connect balance, 15% application fee to the platform.
- Cancel a paid booking → the customer is automatically refunded via `refund-booking`.

### Cancellation & no-show policy (launch version)

> No-shows are now settled automatically from the video call's own record. See **No-shows, settled from the call's own record** below. What follows is the manual flow, which still applies to sessions the record could not settle.

Apply migration `0012_no_show_reports.sql` (Supabase → SQL Editor) before shipping a build with the report button. The policy, as enforced:

- **Cancel/reschedule is free until 24 hours before the start**, for either side. Inside 24 hours a customer who cancels forfeits the payment (the expert keeps the payout); an expert who cancels always triggers a full refund. `refund-booking` enforces this server-side — a customer refund request inside 24h gets a 403 — and the app shows honest copy before an inside-24h cancel.
- **No-show = not joining within 10 minutes of the start.** Customer no-show → the expert keeps the full payout. Expert no-show → full refund + a strike; two strikes in 90 days and the expert is removed.
- **Either participant can report a no-show** from the booking screen, from 10 minutes after the start until 72 hours after. The report sets `no_show_reported_by` / `no_show_reported_at` on the booking — one report per booking.

**Manual resolution flow (no automated attendance tracking at launch):** the alert email arrives → open the booking (Table Editor → `bookings`: who reported, `payment_status`, the row in `profiles` for names) → if the **expert** was the no-show, refund it (Stripe dashboard → Payments → the payment → Refund; the `charge.refunded` webhook flips `payment_status` to `refunded`) and note a strike against the expert — strikes are tracked manually for now, a running note per expert is enough. A **customer** no-show needs no action: the expert keeps the payout. Disputes come to info@palamapp.com within 48 hours and are adjudicated the same way.

### Setting up Daily.co (real video calls)

The MVP flow opens the Daily room URL in an in-app web browser. Daily's hosted call page (camera, mic, screen share, chat) works on mobile browsers. The native in-app video tile comes once we're on a dev build.

**1. Create a Daily account.** [daily.co](https://daily.co) → sign up. Free tier includes 10,000 participant-minutes/month and unlimited rooms.

**2. Grab the API key.** Daily dashboard → **Developers** → **API keys** → copy the key (looks like a long random string).

**3. Apply schema migration `0007_daily_rooms.sql`** (Supabase → SQL Editor).

**4. Deploy the Edge Function.** Supabase dashboard → Edge Functions → Deploy a new function → name: `create-daily-room` → paste from `supabase/functions/create-daily-room/index.ts` → **Verify JWT OFF** → Deploy.

**5. Set the secret.** Supabase Edge Functions → Secrets → add:

```
DAILY_API_KEY=<paste-your-daily-api-key>
```

**6. Test.** Book a video session (test card `4242 4242 4242 4242`), pay, expert accepts. On the booking detail page, tap **Join call** → an in-app browser opens at `https://<your-team>.daily.co/hi-<booking-id-prefix>`. Allow camera/mic. You're in.

## Supply-first launch — reviewing expert applications

The app launches experts-first: anyone can **apply** to be an expert, but only approved experts appear on Discover, and customer booking is off until the doors open.

- **Apply migration `0009_expert_application_status.sql`** (Supabase → SQL Editor) before shipping a build with this code — the app now selects the `status` column on every expert query. Existing experts are backfilled to `approved`; new applications start as `pending`.
- **Apply migration `0011_application_upgrade.sql`** before shipping a build with the upgraded application wizard. It creates the **private `resumes` storage bucket**, adds `resume_url` + `application_goal` to `expert_profiles`, and makes `hourly_rate_cents` nullable (applicants can pick "I'll decide later" — their profile shows "Rate coming soon" and can't be booked until they set one in Studio).
- **To review an application:** Supabase dashboard → **Table Editor** → `expert_profiles` → filter `status = pending`. Check `headline`, `how_i_can_help`, `linkedin_url`, `years_experience`, and `application_goal` (what they hope to get out of Palam — never shown publicly), plus the matching row in `profiles` for the person's name. Then set `status` to `approved` or `rejected`. That's the whole admin flow — no admin UI.
- **To open an applicant's resume:** Supabase dashboard → **Storage** → `resumes` bucket → open the folder named with the applicant's `profile_id` (same value as `expert_profiles.profile_id`) → click the file → **Download**. The bucket is private: only the dashboard and the applicant themselves can read it. Applicants must provide **LinkedIn or a resume** (at least one) — the wizard enforces it.
- `approved` experts appear on Discover immediately and get the full Studio (availability, requests, earnings, Stripe payouts). `pending` applicants see an "application under review" card in Studio; `rejected` sees a polite closed state.
- **Customer booking is on** (since 2026-11-21: customers and experts launch together). `CUSTOMER_BOOKING_ENABLED` in `constants/featureFlags.ts` controls the Book session bar and the booking screen; the Supabase secret of the same name controls the welcome email wording, so keep the two in step. Real cards only work once Stripe is switched from test to live keys; until then the payment sheet says it is in test mode.

### Application email alerts

Get an email the moment someone applies, and send applicants a welcome when you approve them. One-time setup, in order:

1. **Create a free Resend account.** [resend.com](https://resend.com) → sign up.
2. **Create an API key.** Resend dashboard → **API Keys** → **Create API Key** → copy it (starts with `re_`).
3. **Set the Edge Function secrets.** Supabase → Edge Functions → Secrets → add:
   ```
   RESEND_API_KEY=<your-resend-key>
   WEBHOOK_SECRET=<any-long-random-string>
   APPLICATION_ALERT_EMAIL=<where-alerts-go>   # optional
   ```
4. **Deploy the function.** Supabase → Edge Functions → Deploy a new function → name: `notify-application` → paste from `supabase/functions/notify-application/index.ts` → **Verify JWT OFF** → Deploy.
5. **Apply migration `0010_application_webhook.sql`** (Supabase → SQL Editor) — first replace `__WEBHOOK_SECRET__` in the file with the exact same value you set as `WEBHOOK_SECRET` in step 3.

New-application alerts land at `APPLICATION_ALERT_EMAIL` right away. The **approval welcome email** only reaches real applicants once you verify a domain in Resend (Resend → Domains) and switch the `from` address in the function to that domain — Resend's built-in test sender can only email the account owner. Until then, approval emails to anyone else fail quietly (logged, never retried).

## Lifecycle emails

All transactional email is server-side: database webhooks POST row changes to Edge Functions, which send through Resend. The app itself never sends email. Two functions cover everything:

| Email                                   | Trigger                                                                                                 | Recipient                         | Function             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------- |
| Welcome — "You're in"                   | `profiles` INSERT (new sign-up)                                                                         | new user                          | `lifecycle-emails`   |
| New booking request                     | `bookings` INSERT (status `requested`)                                                                  | expert                            | `lifecycle-emails`   |
| Request sent — "you'll hear back soon"  | `bookings` INSERT (status `requested`)                                                                  | customer                          | `lifecycle-emails`   |
| You're booked (time + join steps)       | `bookings` status `requested` → `confirmed`                                                             | customer                          | `lifecycle-emails`   |
| Locked in (short confirmation)          | `bookings` status `requested` → `confirmed`                                                             | expert                            | `lifecycle-emails`   |
| Expert couldn't make it (+ refund line) | `bookings` status → `cancelled`, reason `declined by expert`                                            | customer                          | `lifecycle-emails`   |
| Session cancelled                       | `bookings` status → `cancelled`, any other reason                                                       | expert                            | `lifecycle-emails`   |
| Your refund is through                  | `bookings` payment_status → `refunded` (skipped when the decline email already said "refunded in full") | customer                          | `lifecycle-emails`   |
| No-show owner alert                     | `bookings` `no_show_reported_by` set (columns arrive with the no-show migration)                        | owner (`APPLICATION_ALERT_EMAIL`) | `lifecycle-emails`   |
| No-show acknowledgment                  | same event                                                                                              | whoever reported                  | `lifecycle-emails`   |
| New expert application                  | `expert_profiles` INSERT                                                                                | owner (`APPLICATION_ALERT_EMAIL`) | `notify-application` |
| Application approved                    | `expert_profiles` status → `approved`                                                                   | applicant                         | `notify-application` |

Every email is derived by comparing the row's old and new values, so webhook retries and no-op updates never double-send.

**Setup** (after the [Application email alerts](#application-email-alerts) setup above — it creates the `RESEND_API_KEY` and `WEBHOOK_SECRET` secrets this reuses):

1. **Deploy the function.** Supabase → Edge Functions → Deploy a new function → name: `lifecycle-emails` → paste from `supabase/functions/lifecycle-emails/index.ts` → **Verify JWT OFF** → Deploy.
2. **Apply migration `0013_lifecycle_email_webhooks.sql`** (Supabase → SQL Editor) — first replace `__WEBHOOK_SECRET__` (it appears **twice**) with the exact `WEBHOOK_SECRET` value from the earlier setup.
3. **Optional secrets** (Supabase → Edge Functions → Secrets): `PALAM_TIMEZONE` — IANA zone for times in emails, e.g. `America/New_York` (default UTC; the app always shows the reader's local time). `PLATFORM_FEE_PCT` is read if set, only to show experts their cut.

**What delivers today vs. after domain verification:** until `palamapp.com` is verified in Resend, the test sender (`onboarding@resend.dev`) can only deliver to the Resend account owner's own address — so the two **owner alerts deliver now**, and every customer/expert-facing email fails quietly (logged, returns 200, never retried). To go fully live: Resend → **Domains** → add `palamapp.com` and set the DNS records it shows → once verified, add the secret `PALAM_SENDER` = `Palam <hello@palamapp.com>` (any address on the verified domain). Every email in the table starts delivering immediately — no redeploy needed. The same applies to `notify-application`'s approval email (its `from` still needs the one-line switch described above).

## Booking modes and payment

The price an expert sets is the price of one 30-minute session, and it is exactly what the customer is charged (the `hourly_rate_cents` column keeps its old name; see migration 0021).

- **Instant (default).** The customer picks an open time and pays. The Stripe webhook marks the payment captured and the booking confirmed in one step.
- **Approve requests first.** An expert can switch this on under Studio, Availability. Checkout then only places a hold on the card (`capture_method: manual`). The `respond-to-booking` function charges the hold when the expert accepts and releases it when they decline. Their times are offered at least 24 hours ahead.
- **No answer.** The `expire-requests` function closes an unanswered request 24 hours after it was made, or 12 hours before the session if that comes first, and releases the hold. Halfway through it sends the expert one nudge. It also frees time slots whose checkout was abandoned.
- **Who changes what.** The database refuses a hand-made `confirmed` status (migration 0022). Accepting, declining and an expert's cancellation all go through `respond-to-booking`, so the money always follows the decision. A customer's cancellation still uses `refund-booking`, which applies the 24-hour rule to charged sessions and simply releases a hold.

- **Free intro calls.** An expert can offer a free 15-minute intro in hours they set aside (Studio, Availability). The database, not the app, decides what an intro is: always 15 minutes, always free, one per customer per expert, and no more than the expert's weekly limit (migration 0023). A paid session is likewise always 30 minutes at the expert's price, whatever the app sends. Intros skip Stripe entirely.

Deploying functions: sign in once with `npx supabase login`, then `npx supabase functions deploy <name> --no-verify-jwt --project-ref dthpwxpxjhbsgzcjnept` deploys straight from this folder.

## Notifications and reminders

Who hears what, and how. "Push" means a notification on the device itself.

| Moment | Customer | Expert |
| --- | --- | --- |
| Request sent (approve-first) | Email | Email and push, with a 24-hour deadline; one email nudge halfway |
| Booked (instant) or accepted | Email with a calendar file, and push | Email with a calendar file; push when it is an instant booking |
| Declined, or closed unanswered | Email and push | Email and push when a request closes |
| Cancelled | Email and push (when the expert cancels) | Email and push (when the customer cancels) |
| A day before (28 to 24 hours) | Email and push | Email and push |
| An hour before (60 to 20 minutes) | Push; email only if no device has push on | Same |
| Ten minutes before (last 12 minutes) | Push | Push |
| One person is in the call, the other is not, two minutes after the start | Whoever is missing: push and email, "X is waiting for you" | Same |
| Twenty minutes after a session both people joined | Push and email asking for a review | Nothing |

- **Join links.** Every reminder, on every channel, and every confirmation email and calendar entry carries that person's own link into the call: `https://app.palamapp.com/join?b=<booking>&k=<key>`. The key is signed by the server (`_shared/join.ts`) for one booking and one side, so it works without signing in and cannot be altered, and it opens that one call and nothing else. The link opens the call from 15 minutes before the start; earlier than that the page says when and goes in by itself if left open. `app/join.tsx` is the page and the `join-call` function is what it asks. The Join button in the app goes through the same function.
- **Who is in the call.** `join-call` writes `bookings.customer_joined_at` and `expert_joined_at` the first time each person goes in (the app cannot write these). That is what "X is waiting for you" and the review prompt go by. Before telling someone the other person is waiting, the server asks Daily how many people are in the room, so nobody is told to hurry to a call the other person has already left.

- **Push works in the web app.** A browser subscribes through the service worker in `public/sw.js` and the subscription is stored in `push_tokens`. Chrome, Edge and Firefox (computer and Android) and Safari on a Mac work in a normal tab. An iPhone or iPad only allows it once Palam has been added to the Home Screen, which is why the web app now has `public/manifest.json` and `app/+html.tsx`; the app shows those steps to anyone on an iPhone browser tab. The phone app, when it exists, registers an Expo token in the same table and needs nothing new on the server.
- **Asking.** The browser's permission question is only ever shown after a tap on "Turn on notifications": on a booking, in an expert's Studio, or under You, Edit account. "Not now" hides the card for a week. Signing out removes that device's subscription so the next person on it gets nothing meant for someone else.
- **Sending.** `supabase/functions/_shared/notify.ts` sends to every device a person has (Web Push for browsers, Expo for phones) and deletes subscriptions a browser has dropped. `_shared/webpush.ts` is the Web Push encryption and sender identification. The server's key pair is created on first use and kept in `push_keys`, which only the service role can read, so there is no secret to set. Only real browser push services are ever contacted.
- **Email** reminders are on by default and can be switched off under You, Edit account. Booking confirmations, changes and cancellations always go by email.
- **Times** are written in each person's own time zone. The app saves the zone the browser reports to `notification_prefs.timezone`; an expert otherwise gets the zone they set their hours in, and anyone whose zone is unknown sees the zone named.
- **Text messages** stay off until three secrets exist in Supabase (Edge Functions, Secrets): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`. Numbers live in `notification_prefs`, which only the owner of the row can read. In the US the Twilio number must be registered for application-to-person messaging before carriers deliver the texts.

How it runs: `lifecycle-emails` is called by a database trigger on every booking change and sends the confirmations. A `pg_cron` job named `palam-send-reminders` calls `send-reminders` every two minutes. Both authenticate with the shared webhook secret, read from Supabase Vault (`palam_webhook_secret`), so the value never appears in this public repository. Each reminder is recorded in `booking_reminders` before it is sent, so nothing is sent twice. The `push` function hands browsers the public key, sends a test notification ("Send a test" in the app), and can send a notice to a list of people for Palam's own use.

To check it: Supabase, Database, Cron shows the job, and Edge Functions, `send-reminders`, Logs shows each run. Migrations `0019_reminders.sql`, `0029_push_notifications.sql` and `0030_call_join_and_review.sql` create the tables and columns. Deploy `lifecycle-emails`, `send-reminders`, `push` and `join-call` with the CLI, not by pasting, because they share the files in `_shared`. `join-call` needs the `DAILY_API_KEY` and `RESEND_API_KEY` secrets the other functions already use.

A link in an email that needs a sign-in (a booking, the review prompt) is remembered while the person signs in, so they land where they were headed (`lib/returnPath.ts`).

## Cancelling a booking

Nothing is cancelled on one tap. The booking screen opens a sheet (`components/booking/CancelSheet.tsx`, wording in `lib/cancelCopy.ts`) that says what happens to the session, the money and the other person, and warns in red about anything that costs the person something:

- **A customer with less than 24 hours to go** is told the payment is not refunded and goes to the expert.
- **An expert with less than 24 hours to go** on a confirmed session is told the customer is refunded in full, they are not paid, and it counts as a late cancellation on their record, with how many they already have in the last 90 days.

That record is real. Migration `0031_cancellation_record.sql` has the database stamp every cancellation with who did it and when (`cancelled_at`, `cancelled_by`) and set `expert_late_cancel` when an expert cancels a confirmed session inside 24 hours. The app cannot write these columns. Each late cancellation emails the owner (`APPLICATION_ALERT_EMAIL`) with the expert's count. Star ratings are not touched; they only come from customer reviews.

**The automatic pause.** Two late cancellations within 90 days pause the expert (migration `0032_reschedule_and_pause.sql`): they are hidden from Discover and closed to new bookings, the sessions they already have still stand, and they get an email and a notification saying why. The pause sets the ordinary `paused` flag plus `palam_paused_at`, and while that is set the expert cannot switch themselves back on. The owner lifts it:

`update expert_profiles set paused = false, palam_paused_at = null, palam_pause_reason = null where profile_id = '<id>';`

The two numbers are settings, not code: `app_config.late_cancel_pause_count` (0 turns the automatic pause off) and `app_config.late_cancel_window_days`. The app reads them for its wording, so changing them changes what experts are told. If they change, update the line in `docs/terms.html` to match.

## Moving a booking (rescheduling)

The better option than cancelling, offered on the booking and again inside the cancel sheet.

- **A customer** taps "Change time" and picks another of the expert's open times (`app/reschedule/[id].tsx`). The booking moves at once: same booking, same payment, no refund round trip. Allowed until 24 hours before the start.
- **An expert** taps "Suggest a new time" and picks up to three of their open times. Nothing moves unless the customer picks one on their booking screen; they can also keep the original time. A move the customer accepts is never recorded against the expert, which is the way out of a late cancellation.
- **A booking can be moved twice** in all (`app_config.max_reschedules`).

Every rule is enforced by database functions in migration 0032 (`reschedule_booking`, `propose_reschedule`, `respond_to_reschedule`, `withdraw_reschedule`); the app cannot change a booking's time any other way. A move restarts the reminders for the new time, sends both people an updated calendar file, and keeps the same join link. Suggestions live in `reschedule_proposals`; a database trigger tells `lifecycle-emails`, which emails and notifies the other person.

To see an expert's late cancellations: `select start_at, cancelled_at from bookings where expert_profile_id = '<id>' and expert_late_cancel order by cancelled_at desc;`

## No-shows, settled from the call's own record

Palam does not decide a no-show from what anyone reports. Each booking has its own **private** video room, each person goes in with their own pass, and the room tells Palam every time someone comes in or leaves. Ten minutes after the scheduled finish that record is read and the session is settled. Migration `0033_attendance_and_no_shows.sql`; the rules are in `supabase/functions/_shared/attendance.ts` and tested in `tests/e2e/attendance.spec.ts`.

**How a person gets into the call.** The Join button and every reminder link go through the `join-call` function. It checks who is asking (their sign-in, or the personal key in their link), then hands back the room's address with that person's pass on the end. The room lets nobody in on its address alone, and there is no waiting screen in front of it: opening your link puts you in the room. `bookings.call_room_url` now holds Palam's own join page (`/join?b=<booking>`), never the room's address.

**The record.** `daily-webhook` receives Daily's signed "joined" and "left" reports and writes one row per visit to `call_sessions` (service role only). `send-reminders` sets the reporting line up by itself, keeps its signing secret in `daily_webhook`, and re-checks it every 15 minutes. Before anything is decided, Daily's own after-the-fact list of who was in the room is merged in, so a report that never arrived does not go missing.

**The rules.** Roll call is 10 minutes after the scheduled start.

| What the record shows | Outcome | What happens |
| --- | --- | --- |
| Together 20 minutes or more | `held` | Nothing. The review prompt goes out as usual. |
| Together 5 to 20 minutes | `short` | Stands as held. |
| Under 5 minutes together, and the expert was never in the room by roll call while the customer came | `expert_no_show` | Full refund, automatically. One strike. Both are told. |
| Under 5 minutes together, the customer is there at roll call and the expert is not (joined and left counts) | `expert_no_show` | The same. |
| Under 5 minutes together, the expert is there at roll call and was there for 5 of the first 10 minutes, the customer is not | `customer_no_show` | No refund; the expert keeps the payout. Both are told. |
| Anything else: nobody in the room, both there at roll call but barely together, the expert arrived too late to have waited, someone in the room without a pass, or the record could not be read | `needs_review` | **Nothing moves.** The owner gets an email with the visits and decides. |

A visit under 15 seconds is ignored, and leaving and coming back inside a minute (a refresh, a dropped connection) counts as never having left.

**Messages.** At roll call, whoever is waiting alone is told where they stand: a waiting customer that they can leave and will be refunded, a waiting expert that they can leave and keep the payout. The other person is told too. When the session is settled, both get the result by push and email, and the owner (`APPLICATION_ALERT_EMAIL`) gets the visits, the money and the strike count. The booking screen shows the outcome and who was in the call when.

**Refunds.** `_shared/refund.ts` refunds in full with `reverse_transfer` and `refund_application_fee`, so the expert's share is pulled back and Palam's fee returned; Palam is out only Stripe's processing fee. Cancellation refunds (`refund-booking`) use the same code. If the expert's share cannot be pulled back (their Stripe balance was already paid out), the customer is still refunded, from Palam, and the owner's email says so in bold. Expert payouts are held until 48 hours after the session (next section), so this should only happen for a refund made after that.

**Strikes.** A strike is `bookings.no_show_strike`. Two inside 90 days pause the expert's profile (same pause as late cancellations, reason `no_shows`) until the owner has looked. Late cancellations are counted separately.

**The numbers** are in `app_config`: `no_show_grace_minutes` (10), `no_show_wait_minutes` (5), `session_held_minutes` (20), `session_floor_minutes` (5), `no_show_strike_count` (2), `no_show_strike_window_days` (90), `auto_refund_expert_no_show` (true; set false and the outcome is still decided but the refund is left to the owner), `attendance_live_from` (sessions before it are never settled automatically).

**For the owner, in the SQL editor:**

```sql
-- Who was in the room for a booking, and when
select role, joined_at, left_at, duration_seconds, source
from public.call_sessions where booking_id = '<booking id>' order by joined_at;

-- What was decided
select attendance_outcome, attendance_decided_at, attendance_detail, no_show_strike, payment_status
from public.bookings where id = '<booking id>';

-- Excuse a strike (a Palam or video fault, a real emergency)
update public.bookings set no_show_strike = false where id = '<booking id>';

-- Lift a pause
update public.expert_profiles
set paused = false, palam_paused_at = null, palam_pause_reason = null
where profile_id = '<expert id>';
```

**What the record cannot tell.** It shows that a person's pass was connected, not that someone was sitting there or that sound and picture worked. Those complaints, and anything the customer or expert writes in about within 48 hours, still go to a person. The "Report a no-show" link is still on the booking screen for sessions the record did not settle.

**Not built yet:** the customer's one-tap "it was cut short" claim; a contest button in the app (people write to info@palamapp.com); a strike that stays provisional for 48 hours.

## When experts are paid (the payout hold)

An expert's share of a session stays in their Stripe balance until the session has happened, then Palam sends it to their bank: **48 hours after the scheduled finish** (`app_config.payout_hold_hours`). Held there, a refund for a no-show pulls it straight back. Before this, Stripe paid it out on its own daily schedule, often before the session took place, and Palam had to cover the refund. Migration `0034_payout_hold.sql`; the code is `supabase/functions/_shared/payouts.ts`, run by `send-reminders` every two minutes.

- **The hold.** Every expert Stripe account is set to manual payouts: new ones when `create-connect-account` makes them, existing ones by the scheduled job. `expert_profiles.payouts_held_at` says when. A payment taken after that is marked `payout_state = 'held'` on its booking by the database.
- **The release.** Once a held booking is 48 hours past its finish it is paid out, for exactly that booking's amount (the price less Palam's fee), so paying one session never sweeps up money held for another. It is only paid if the session stands: settled as `held`, `short` or `customer_no_show`, or cancelled late by the customer with no refund. The expert gets a "Payout sent" notification.
- **What waits.** A session that is `needs_review`, has a no-show report on it, or was never settled is not paid out until you say so. A day overdue, you get one email at `APPLICATION_ALERT_EMAIL` saying why. If the money is simply not yet available in the expert's Stripe balance (Stripe releases card payments after about two business days), the job tries again every run.
- **Refunded bookings** drop out of the hold by themselves.

```sql
-- What is being held, and why anything is waiting
select id, expert_profile_id, end_at, price_cents - stripe_application_fee_cents as cents,
       payout_state, attendance_outcome, payout_note
from public.bookings where payout_state in ('held', 'on_hold', 'approved', 'releasing') order by end_at;

-- Pay one out at the next run, whatever the record says
update public.bookings set payout_state = 'approved' where id = '<booking id>';

-- Stop one being paid out (a complaint came in), and let it go again
update public.bookings set payout_state = 'on_hold' where id = '<booking id>';
update public.bookings set payout_state = 'held' where id = '<booking id>';
```

Stripe does not provide escrow; this is delayed payout, which Stripe allows for up to two years in the US. Money that was already in an expert's Stripe balance before their account was switched (from payments taken earlier) is not released by Palam: pay it out from the Stripe dashboard. Payouts are per booking, not batched; if Stripe charges Palam per payout on the live plan, batching per expert per day is the change to make.

## Reporting and blocking

Anyone signed in can **report** a person or a review, and **block** a person. Migration `0035_reports_and_blocks.sql`; the sheet is `components/account/ReportSheet.tsx`.

- **Where:** "Report or block" at the foot of an expert's profile and of a booking, and "Report this review" under each review.
- **A report** goes into `reports` and emails the owner (`APPLICATION_ALERT_EMAIL`) at once with who, why, their words, and the review or booking it concerns. The person reported is never told who sent it. The App Store and Google Play expect reports of objectionable content to be acted on within 24 hours.
- **A block** goes into `blocks`. The blocker stops seeing that expert on Discover, and the database refuses a booking between the two in either direction ("This expert is not available to book."). The blocked person is not told. Blocked people are listed under You, Blocked people, with Unblock.
- **For the owner, in the SQL editor:**

```sql
-- Open reports, newest first
select r.created_at, r.reason, r.details, reporter.display_name as from_whom,
       reported.display_name as about, r.review_id, r.booking_id, r.id
from public.reports r
left join public.profiles reporter on reporter.id = r.reporter_id
left join public.profiles reported on reported.id = r.reported_user_id
where r.status = 'open' order by r.created_at desc;

-- Close one once dealt with; remove a review
update public.reports set status = 'closed' where id = '<report id>';
delete from public.reviews where id = '<review id>';
```

## The phone app: coming back from Stripe, and notifications

- **Paying, and setting up payouts.** In the phone app Stripe opens in the system's sign-in style browser. When the person finishes, Stripe sends that browser to `https://palamapp.com/booking/<id>?stripe=success` (the `APP_DEEP_LINK_RETURN_BASE` secret), which is the hand-off page `docs/404.html`. That page redirects to `palam://booking/<id>?stripe=success`, which closes the browser and returns to the app (`services/stripe.ts`). The booking screen then checks for the payment for half a minute before saying it did not go through. Closing the browser by hand is never reported as "payment not completed".
- **Notifications.** `services/pushNative.ts` shows a notification that arrives while the app is open, sets up the Android channel, and opens the screen a tapped notification is about. The permission question is only asked from the "Turn on notifications" button. Turning notifications off removes this phone's registration and is remembered on the phone.
- **Still to do for the stores:** links in emails opening the app instead of the website (needs the Apple team ID and the Android signing fingerprint, which exist once the developer accounts do), and push credentials for each store.

## Other things worth knowing (December 2026)

- **Visitors can browse, once there are enough experts.** `/experts` lists bookable experts without an account. The page and its link on the welcome screen only appear once 12 experts can be booked (`BROWSE_MIN_EXPERTS` in `constants/business.ts`); below that the page sends people to the welcome screen. Each expert's own profile link is open to visitors either way.
- **Discover lists only people who can be booked** (`isBookable` in `lib/discover.ts`): an approved expert with no hours or no price is left out until they have both. Their own link still works.
- **Signing in returns you** to the expert or booking you were headed for (`lib/returnPath.ts`).
- **Earnings** count sessions that have taken place and were paid for (`lib/earnings.ts`), and show what is waiting to be paid out and what has been.
- **A rejected applicant** gets an email (`notify-application`) and sees the contact address in Studio.
- **Deleting an account** is refused while a payout is waiting or a paid session ended in the last 48 hours, and removes the person's uploaded photo, cover and resume.

## Sign-in with Google or Apple

The sign-in screen shows "Continue with Google" / "Continue with Apple" above the email field for whichever providers are enabled in Supabase (Authentication → Sign In / Providers). The app reads the project's public auth settings, so enabling a provider needs no new build. Web only for now; the phone app will need a native sign-in sheet. The redirect address `https://app.palamapp.com/auth-callback` must be in Supabase's allowed redirect URLs.

## Verified mobile number before a first booking

Migration 0028 and the `verify-phone` function. A customer proves a mobile number once, with a code texted by Twilio Verify, before their first booking; the number is kept privately in `notification_prefs` and is never shown to experts.

- Secrets (Supabase → Edge Functions → Secrets): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`.
- The requirement is **off** until switched on, because nobody can pass a check that cannot send its code:
  `update public.app_config set phone_verification_required = true;`
- While on, the booking screen asks for the number first and the database refuses a booking from a customer without a verified one.

## Account deletion

Google Play requires apps with sign-up to offer in-app account deletion. The flow lives on the **You** tab → "Delete account": the user types DELETE, the `delete-account` Edge Function verifies them, refuses if they still have an upcoming/active booking, and otherwise deletes the auth user — the schema's `on delete cascade` chain removes the profile, expert application, bookings, reviews, and messages. Stripe is never touched: an expert's Connect account stays theirs.

- **Deploy the function.** Supabase → Edge Functions → Deploy a new function → name: `delete-account` → paste from `supabase/functions/delete-account/index.ts` → **Verify JWT OFF** → Deploy. No extra secrets needed.
- **Play Console data-deletion URL.** Play also asks for a web page where users can request deletion without the app. That page will live on the palamapp.com site (being built separately) — point the Play Console "Data deletion" field at it once it's up.

## Website (palamapp.com)

The public site — landing page, privacy policy, terms, and the account-deletion page Google Play requires — lives in `docs/` and is served free by **GitHub Pages**. Plain HTML/CSS, no build step: edit a file in `docs/`, push to `main`, and the live site updates within a minute or two.

**The site must be live before the Play submission.** The Play Console asks for a privacy-policy URL (`https://palamapp.com/privacy.html`) and an account-deletion URL (`https://palamapp.com/delete-account.html`), and reviewers open both. `https://palamapp.com` also serves as the business URL for Stripe.

### Enable GitHub Pages (one time)

1. GitHub → the `ChatHi-eng/human-intelligence` repo → **Settings** → **Pages** (left sidebar).
2. Under **Build and deployment** → **Source**: choose **Deploy from a branch**.
3. Branch: **main**, folder: **/docs** → **Save**.
4. In the **Custom domain** box, enter `palamapp.com` → **Save** (the `docs/CNAME` file already matches it).
5. After the DNS records below are in place and the page says "DNS check successful", tick **Enforce HTTPS**.

The site goes up at `https://chathi-eng.github.io/human-intelligence/` within a couple of minutes, and at `https://palamapp.com` once DNS propagates.

### DNS records for palamapp.com (at the domain registrar)

| Type  | Host/Name | Value                  |
| ----- | --------- | ---------------------- |
| A     | `@`       | 185.199.108.153        |
| A     | `@`       | 185.199.109.153        |
| A     | `@`       | 185.199.110.153        |
| A     | `@`       | 185.199.111.153        |
| CNAME | `www`     | `chathi-eng.github.io` |

All four A records on the apex (`@`), not just one. Propagation can take minutes to a few hours — Settings → Pages shows "DNS check successful" when it's done.

## Web app & share links (app.palamapp.com)

Every **approved** expert has a public, shareable profile at `https://app.palamapp.com/expert/<id>` — the "Share your profile" button on the You tab and in Studio copies it to the clipboard. The link renders the full profile (headline, pitch, rate, reviews) with no sign-in, ending in an invite-only CTA that points to palamapp.com. It's the cheapest growth loop we have: experts paste it into their LinkedIn bio.

### Deploying the web app

```powershell
powershell -ExecutionPolicy Bypass -File scripts\deploy-web.ps1
```

The script:

1. builds the static web bundle with `npx expo export --platform web` (into `dist/`, gitignored);
2. drops in `CNAME` (`app.palamapp.com`), `.nojekyll` (so Pages serves `_expo/*` verbatim), and `404.html` (a copy of `index.html` — the SPA fallback that makes deep links like `/expert/<id>` load);
3. force-pushes `dist/` as a fresh single-commit `main` to the public repo **`ChatHi-eng/palam-web`** (creating it with `gh` if needed — it holds built output only, never source);
4. enables GitHub Pages on that repo via the API (or prints the one manual step).

Redeploy after any app change you want on the web: just run the script again.

### DNS record for app.palamapp.com (one time, at the registrar)

| Type  | Host/Name | Value                  |
| ----- | --------- | ---------------------- |
| CNAME | `app`     | `chathi-eng.github.io` |

Until this record exists, the `palam-web` Pages site redirects its `github.io` URL to `app.palamapp.com` and the browser shows a DNS error — that's expected, not a broken deploy. Once it propagates, tick **Enforce HTTPS** under the `palam-web` repo → Settings → Pages.

### Privacy model — what the anonymous web can see

Migration `supabase/migrations/0016_public_expert_profiles.sql` (apply in the Supabase SQL editor) adds `anon` read policies scoped to the public surface:

- **Public (approved experts only):** the expert profile row (headline, pitch, rate, years, verified), the display name / avatar / bio behind it, credentials, availability, and reviews. Avatar and cover images were already in public buckets.
- **Never public:** pending/rejected applications, customer profiles, bookings, messages, earnings — and reviewer identities: reviews render as "Customer" for anonymous visitors because the reviewer's profile row stays hidden.
- **Vetting fields caveat:** RLS is row-level, so `resume_url` / `application_goal` / `linkedin_url` on _approved_ rows are technically selectable by a crafted anonymous API query. Our client never selects them (`EXPERT_SELECT` in `services/api.ts` is an explicit column list — keep it that way; `tests/e2e/public-profile.spec.ts` asserts it), and the resume file itself lives in the private `resumes` bucket, so a leaked path serves nothing. The migration header documents the column-level `GRANT` hardening if we ever want the hard guarantee.

## Scripts

| Command                                           | What it does                                            |
| ------------------------------------------------- | ------------------------------------------------------- |
| `npm start`                                       | Start the Expo dev server                               |
| `npm run ios` / `npm run android` / `npm run web` | Open in the relevant target                             |
| `npm run lint`                                    | ESLint via `expo lint`                                  |
| `npm run format`                                  | Prettier write                                          |
| `npm run format:check`                            | Prettier check (CI)                                     |
| `npm run typecheck`                               | `tsc --noEmit`                                          |
| `npm run test:e2e`                                | Playwright web E2E (set `E2E_PORT` if 8081 is busy)     |
| `scripts\deploy-web.ps1`                          | Build + publish the web app to GitHub Pages (see above) |

## Engineering standards

- TypeScript strict + `noUncheckedIndexedAccess`. No `any` without a justification comment.
- Every screen and reusable component has a typed props interface.
- UI never imports `@supabase/supabase-js`, `@stripe/stripe-react-native`, `@daily-co/react-native-daily-js`, `expo-calendar`, or `expo-notifications` directly — always go through `services/*`.
- Errors surface via the shared `ErrorBoundary` + `react-native-toast-message`.
- Loading + empty states everywhere — no blank screens during fetch.
- No magic numbers in component files — shared values live in `constants/theme.ts`.

## Roadmap (post-scaffold)

- `feat/auth-supabase` — wire real Supabase auth, replace the mock `authStore`
- `feat/booking-flow` — real Stripe PaymentSheet (requires dev build)
- `feat/video-daily` — real Daily.co call screen (requires dev build)
- `feat/expert-profile` — credential uploads, verification flow
- `feat/notifications` — Expo push (booking emails are done — see [Lifecycle emails](#lifecycle-emails))
