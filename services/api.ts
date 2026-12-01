// Application-level data API. UI talks to hooks; hooks call functions here;
// these functions are the only place that knows about the Supabase row shape.
// If we ever swap the backend, only this file changes.
import { getSupabase } from './supabase';
import { industryLabels } from '@/constants/industries';
import type {
  AvailabilityDate,
  AvailabilityKind,
  AvailabilityWindow,
  BackgroundType,
  Credential,
  Expert,
  ExpertStatus,
  Profile,
} from '@/types/user';
import type {
  Booking,
  BookingKind,
  BookingStatus,
  CallMedium,
  PaymentStatus,
  RescheduleProposal,
  TimeSlot,
} from '@/types/booking';
import type { Review } from '@/types/review';
import type { Conversation, Message } from '@/types/message';

const sb = () => {
  const client = getSupabase();
  if (!client) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env.',
    );
  }
  return client;
};

// ---------- Row types (snake_case, mirroring the DB) ----------

type ProfileRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
};

type ExpertProfileRow = {
  profile_id: string;
  status: ExpertStatus;
  linkedin_url: string | null;
  industry_id: string;
  industry_ids?: string[] | null;
  industry_custom?: string | null;
  location?: string | null;
  current_title?: string | null;
  current_company?: string | null;
  topics?: string[] | null;
  timezone?: string | null;
  paused?: boolean | null;
  palam_paused_at?: string | null;
  buffer_minutes?: number | null;
  auto_accept?: boolean | null;
  intro_enabled?: boolean | null;
  intro_weekly_limit?: number | null;
  headline: string;
  hourly_rate_cents: number | null;
  years_experience: number;
  verified: boolean;
  cover_image_url: string | null;
  rating_average: number;
  rating_count: number;
  how_i_can_help: string | null;
  stripe_connect_account_id: string | null;
  stripe_connect_payouts_enabled: boolean;
  created_at: string;
  updated_at: string;
};

type CredentialRow = {
  id: string;
  expert_profile_id: string;
  title: string;
  issuer: string;
  year: number;
  end_year: number | null;
  type: BackgroundType;
};

type AvailabilityRow = {
  id: string;
  expert_profile_id: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
  kind?: 'session' | 'intro' | null;
};

type AvailabilityDateRow = {
  id: string;
  expert_profile_id: string;
  date: string;
  start_minute: number;
  end_minute: number;
  blocked?: boolean | null;
};

type BookingRow = {
  id: string;
  customer_id: string;
  expert_profile_id: string;
  start_at: string;
  end_at: string;
  medium: CallMedium;
  status: BookingStatus;
  payment_status: PaymentStatus;
  price_cents: number;
  booking_mode?: 'instant' | 'approval' | null;
  kind?: 'session' | 'intro' | null;
  call_room_url: string | null;
  customer_note?: string | null;
  // Present when the query joins the customer's profile.
  customer?: { display_name: string; avatar_url: string | null } | null;
  no_show_reported_by?: string | null;
  no_show_reported_at?: string | null;
  reschedule_count?: number | null;
  previous_start_at?: string | null;
  attendance_outcome?: Booking['attendanceOutcome'];
  stripe_application_fee_cents?: number | null;
  payout_state?: string | null;
  payout_released_at?: string | null;
  attendance_detail?: {
    togetherMinutes?: number;
    spans?: { customer?: [string, string][]; expert?: [string, string][] };
  } | null;
  created_at: string;
  updated_at: string;
};

type ReviewRow = {
  id: string;
  booking_id: string;
  customer_id: string;
  expert_profile_id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string | null;
  created_at: string;
  profiles?: { display_name: string; avatar_url: string | null } | null;
};

type ExpertWithRelations = ExpertProfileRow & {
  profiles: ProfileRow | null;
  credentials: CredentialRow[];
  availability_windows: AvailabilityRow[];
  availability_dates: AvailabilityDateRow[];
};

// ---------- Mappers (snake_case → app types) ----------

const mapProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  role: 'customer',
  displayName: row.display_name,
  avatarUrl: row.avatar_url,
  bio: row.bio,
  createdAt: row.created_at,
});

const mapCredential = (row: CredentialRow): Credential => ({
  id: row.id,
  title: row.title,
  issuer: row.issuer,
  year: row.year,
  endYear: row.end_year,
  type: row.type,
});

const mapAvailability = (row: AvailabilityRow): AvailabilityWindow => ({
  weekday: row.weekday as AvailabilityWindow['weekday'],
  startMinute: row.start_minute,
  endMinute: row.end_minute,
  kind: row.kind ?? 'session',
});

const mapAvailabilityDate = (row: AvailabilityDateRow): AvailabilityDate => ({
  id: row.id,
  date: row.date,
  startMinute: row.start_minute,
  endMinute: row.end_minute,
  blocked: row.blocked ?? false,
});

const mapExpert = (row: ExpertWithRelations): Expert | null => {
  if (!row.profiles) return null;
  return {
    id: row.profile_id,
    role: 'expert',
    status: row.status,
    linkedinUrl: row.linkedin_url,
    displayName: row.profiles.display_name,
    avatarUrl: row.profiles.avatar_url,
    bio: row.profiles.bio,
    industryId: row.industry_id,
    // Main field first. Rows from before migration 0027 only have the one.
    industryIds: [
      row.industry_id,
      ...(row.industry_ids ?? []).filter((id) => id !== row.industry_id),
    ],
    industryCustom: row.industry_custom ?? null,
    location: row.location ?? null,
    currentTitle: row.current_title ?? null,
    currentCompany: row.current_company ?? null,
    topics: row.topics ?? [],
    headline: row.headline,
    sessionPrice: row.hourly_rate_cents,
    yearsExperience: row.years_experience,
    ratingAverage: Number(row.rating_average),
    ratingCount: row.rating_count,
    howICanHelp: row.how_i_can_help,
    credentials: (row.credentials ?? []).map(mapCredential),
    availability: (row.availability_windows ?? []).map(mapAvailability),
    availabilityDates: (row.availability_dates ?? []).map(mapAvailabilityDate),
    timezone: row.timezone ?? null,
    autoAccept: row.auto_accept ?? true,
    introEnabled: row.intro_enabled ?? false,
    introWeeklyLimit: row.intro_weekly_limit ?? 3,
    paused: row.paused ?? false,
    pausedByPalam: Boolean(row.palam_paused_at),
    bufferMinutes: row.buffer_minutes ?? 0,
    verified: row.verified,
    coverImageUrl: row.cover_image_url ?? '',
    stripeConnectAccountId: row.stripe_connect_account_id,
    stripeConnectPayoutsEnabled: row.stripe_connect_payouts_enabled,
    createdAt: row.created_at,
  };
};

const mapBooking = (row: BookingRow): Booking => ({
  id: row.id,
  customerId: row.customer_id,
  expertId: row.expert_profile_id,
  slot: { startIso: row.start_at, endIso: row.end_at },
  medium: row.medium,
  status: row.status,
  paymentStatus: row.payment_status,
  priceCents: row.price_cents,
  kind: row.kind ?? 'session',
  bookingMode: row.booking_mode ?? 'approval',
  callRoomUrl: row.call_room_url,
  customerNote: row.customer_note ?? null,
  customerName: row.customer?.display_name ?? null,
  customerAvatarUrl: row.customer?.avatar_url ?? null,
  // ?? null keeps older databases working until migration 0012 is applied.
  noShowReportedBy: row.no_show_reported_by ?? null,
  noShowReportedAt: row.no_show_reported_at ?? null,
  rescheduleCount: row.reschedule_count ?? 0,
  previousStartIso: row.previous_start_at ?? null,
  attendanceOutcome: row.attendance_outcome ?? null,
  applicationFeeCents: row.stripe_application_fee_cents ?? null,
  payoutState: row.payout_state ?? null,
  payoutReleasedIso: row.payout_released_at ?? null,
  attendance: row.attendance_detail
    ? {
        togetherMinutes: row.attendance_detail.togetherMinutes ?? 0,
        customer: row.attendance_detail.spans?.customer ?? [],
        expert: row.attendance_detail.spans?.expert ?? [],
      }
    : null,
  createdAt: row.created_at,
});

const mapReview = (row: ReviewRow): Review => ({
  id: row.id,
  bookingId: row.booking_id,
  customerId: row.customer_id,
  expertId: row.expert_profile_id,
  rating: row.rating,
  comment: row.comment,
  createdAt: row.created_at,
  reviewerName: row.profiles?.display_name ?? null,
  reviewerAvatarUrl: row.profiles?.avatar_url ?? null,
});

// Shared select string for Expert + relations.
const EXPERT_SELECT = `
  profile_id, status, linkedin_url, industry_id, industry_ids, industry_custom, location, current_title, current_company,
  topics, timezone, paused, palam_paused_at, buffer_minutes, auto_accept, intro_enabled, intro_weekly_limit, headline, hourly_rate_cents, years_experience,
  verified, cover_image_url, rating_average, rating_count, how_i_can_help,
  stripe_connect_account_id, stripe_connect_payouts_enabled, created_at, updated_at,
  profiles!inner(id, display_name, avatar_url, bio, created_at, updated_at),
  credentials(id, expert_profile_id, title, issuer, year, end_year, type),
  availability_windows(id, expert_profile_id, weekday, start_minute, end_minute, kind),
  availability_dates(id, expert_profile_id, date, start_minute, end_minute, blocked)
`;

// Bookings with the customer's public profile, so the expert sees who booked.
const BOOKING_SELECT = '*, customer:profiles!bookings_customer_id_fkey(display_name, avatar_url)';

// ---------- Storage uploads ----------

export type ImageBucket = 'avatars' | 'cover-images';

const extensionFor = (mime: string): string => {
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  return 'jpg';
};

// Uploads to <bucket>/<userId>/<filename>. Convention enforced by RLS.
export const uploadImage = async (
  bucket: ImageBucket,
  userId: string,
  uri: string,
  mimeType: string,
): Promise<string> => {
  const client = sb();
  const ext = extensionFor(mimeType);
  // Stable filenames per bucket so re-uploads overwrite (avoids orphaned files).
  const filename = bucket === 'avatars' ? 'avatar' : 'cover';
  const path = `${userId}/${filename}.${ext}`;
  // Fetch the local file as a binary blob — works in Expo Go + web.
  const response = await fetch(uri);
  const blob = await response.blob();
  const { error } = await client.storage.from(bucket).upload(path, blob, {
    contentType: mimeType,
    upsert: true,
  });
  if (error) throw error;
  const { data } = client.storage.from(bucket).getPublicUrl(path);
  // Append a cache-busting param so RN <Image /> picks up the new file after upload.
  return `${data.publicUrl}?v=${Date.now()}`;
};

const resumeExtensionFor = (mime: string): string => {
  if (mime.includes('pdf')) return 'pdf';
  if (mime.includes('openxmlformats')) return 'docx';
  return 'doc';
};

// Uploads to resumes/<userId>/resume.<ext> and returns the STORAGE PATH, not a
// URL — the bucket is private (vetting material), so the only readers are the
// applicant themselves (RLS) and the vetting team via the dashboard.
export const uploadResume = async (
  userId: string,
  uri: string,
  mimeType: string,
): Promise<string> => {
  const client = sb();
  const path = `${userId}/resume.${resumeExtensionFor(mimeType)}`;
  const response = await fetch(uri);
  const blob = await response.blob();
  const { error } = await client.storage.from('resumes').upload(path, blob, {
    contentType: mimeType,
    upsert: true,
  });
  if (error) throw error;
  return path;
};

// ---------- Profiles ----------

export const fetchMyProfile = async (userId: string): Promise<Profile | null> => {
  const { data, error } = await sb()
    .from('profiles')
    .select('id, display_name, avatar_url, bio, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapProfile(data as ProfileRow) : null;
};

export type ProfilePatch = Partial<{
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
}>;

export const updateMyProfile = async (userId: string, patch: ProfilePatch): Promise<void> => {
  const update: Record<string, unknown> = {};
  if (patch.displayName !== undefined) update.display_name = patch.displayName;
  if (patch.avatarUrl !== undefined) update.avatar_url = patch.avatarUrl;
  if (patch.bio !== undefined) update.bio = patch.bio;
  const { error } = await sb().from('profiles').update(update).eq('id', userId);
  if (error) throw error;
};

// ---------- Experts ----------

export type ExpertsFilters = {
  industryId?: string;
  query?: string;
  minRating?: number;
  maxSessionPriceCents?: number;
};

export const fetchExperts = async (filters: ExpertsFilters = {}): Promise<Expert[]> => {
  let q = sb()
    .from('expert_profiles')
    .select(EXPERT_SELECT)
    // Supply-first launch: only owner-approved experts appear on Discover.
    .eq('status', 'approved')
    // Paused experts keep their profile but leave the list.
    .eq('paused', false)
    .order('rating_average', { ascending: false });
  // Any of the expert's fields counts, not just their main one.
  if (filters.industryId) q = q.contains('industry_ids', [filters.industryId]);
  if (typeof filters.minRating === 'number') q = q.gte('rating_average', filters.minRating);
  if (typeof filters.maxSessionPriceCents === 'number') {
    q = q.lte('hourly_rate_cents', filters.maxSessionPriceCents);
  }
  const { data, error } = await q;
  if (error) throw error;
  const experts = (data as unknown as ExpertWithRelations[])
    .map(mapExpert)
    .filter((e): e is Expert => e !== null);
  return filterExpertsByQuery(experts, filters.query);
};

// Text search over what an expert says about themselves. Every word has to
// appear somewhere, so "tax startup" finds a startup tax adviser. Exported so
// screens can search an already-loaded list without refetching per keystroke.
export const filterExpertsByQuery = (experts: Expert[], query: string | undefined): Expert[] => {
  const terms = (query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return experts;
  return experts.filter((e) => {
    const haystack = [
      e.displayName,
      e.headline,
      e.bio ?? '',
      e.howICanHelp ?? '',
      industryLabels(e.industryIds, e.industryCustom).join(' '),
      e.location ?? '',
      e.currentTitle ?? '',
      e.currentCompany ?? '',
      e.topics.join(' '),
      e.credentials.map((c) => `${c.title} ${c.issuer}`).join(' '),
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((t) => haystack.includes(t));
  });
};

export const fetchExpert = async (id: string): Promise<Expert | null> => {
  const { data, error } = await sb()
    .from('expert_profiles')
    .select(EXPERT_SELECT)
    .eq('profile_id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapExpert(data as unknown as ExpertWithRelations) : null;
};

export type ExpertProfileInput = {
  industryId: string;
  // Every field, main one first. Left out, the stored list is kept.
  industryIds?: string[];
  location?: string | null;
  headline: string;
  // null = "I'll decide later" on the application wizard.
  sessionPriceCents: number | null;
  yearsExperience: number;
  coverImageUrl?: string | null;
  howICanHelp?: string | null;
  linkedinUrl?: string | null;
  // Application-only fields (vetting material, never shown publicly).
  // Optional so ordinary profile edits leave them untouched.
  resumeUrl?: string | null;
  applicationGoal?: string | null;
  // Set by the application wizard; optional so profile edits that don't
  // carry them leave the stored values alone.
  industryCustom?: string | null;
  currentTitle?: string | null;
  currentCompany?: string | null;
  topics?: string[];
};

export const upsertMyExpertProfile = async (
  userId: string,
  input: ExpertProfileInput,
): Promise<void> => {
  const row: Record<string, unknown> = {
    profile_id: userId,
    industry_id: input.industryId,
    headline: input.headline,
    hourly_rate_cents: input.sessionPriceCents,
    years_experience: input.yearsExperience,
    cover_image_url: input.coverImageUrl ?? null,
    how_i_can_help: input.howICanHelp ?? null,
  };
  // Only the application wizard sends linkedinUrl / resumeUrl /
  // applicationGoal — leave them untouched on ordinary profile edits so
  // re-saving never wipes the applicant's vetting material.
  // status is never written from the client: new rows default to 'pending'
  // and only the owner flips it in the Supabase table editor.
  if (input.linkedinUrl !== undefined) row.linkedin_url = input.linkedinUrl;
  if (input.resumeUrl !== undefined) row.resume_url = input.resumeUrl;
  if (input.applicationGoal !== undefined) row.application_goal = input.applicationGoal;
  if (input.industryIds !== undefined) row.industry_ids = input.industryIds;
  if (input.location !== undefined) row.location = input.location?.trim() || null;
  if (input.industryCustom !== undefined) row.industry_custom = input.industryCustom;
  if (input.currentTitle !== undefined) row.current_title = input.currentTitle;
  if (input.currentCompany !== undefined) row.current_company = input.currentCompany;
  if (input.topics !== undefined) row.topics = input.topics;
  const { error } = await sb().from('expert_profiles').upsert(row);
  if (error) throw error;
};

// Schedule switches an expert flips on their own: pause and the gap between
// sessions. Separate from the profile upsert so neither can clobber the other.
export const updateMyExpertSettings = async (
  userId: string,
  settings: {
    paused?: boolean;
    bufferMinutes?: number;
    autoAccept?: boolean;
    introEnabled?: boolean;
    introWeeklyLimit?: number;
  },
): Promise<void> => {
  const patch: Record<string, unknown> = {};
  if (settings.introEnabled !== undefined) patch.intro_enabled = settings.introEnabled;
  if (settings.introWeeklyLimit !== undefined) patch.intro_weekly_limit = settings.introWeeklyLimit;
  if (settings.autoAccept !== undefined) patch.auto_accept = settings.autoAccept;
  if (settings.paused !== undefined) patch.paused = settings.paused;
  if (settings.bufferMinutes !== undefined) patch.buffer_minutes = settings.bufferMinutes;
  const { error } = await sb().from('expert_profiles').update(patch).eq('profile_id', userId);
  if (error) throw error;
};

export const deleteMyExpertProfile = async (userId: string): Promise<void> => {
  const { error } = await sb().from('expert_profiles').delete().eq('profile_id', userId);
  if (error) throw error;
};

// ---------- Background (work / education / certifications / other) ----------

export type BackgroundEntryInput = {
  type: BackgroundType;
  title: string;
  issuer: string;
  year: number;
  endYear?: number | null;
};

export const addCredential = async (expertId: string, c: BackgroundEntryInput): Promise<void> => {
  const { error } = await sb()
    .from('credentials')
    .insert({
      expert_profile_id: expertId,
      type: c.type,
      title: c.title,
      issuer: c.issuer,
      year: c.year,
      end_year: c.endYear ?? null,
    });
  if (error) throw error;
};

export const deleteCredential = async (id: string): Promise<void> => {
  const { error } = await sb().from('credentials').delete().eq('id', id);
  if (error) throw error;
};

// ---------- Availability ----------

export const setAvailability = async (
  expertId: string,
  windows: AvailabilityWindow[],
  timeZone?: string | null,
  // Paid-session hours and free-intro hours are saved separately, so saving
  // one set never wipes the other.
  kind: AvailabilityKind = 'session',
): Promise<void> => {
  const client = sb();
  if (timeZone) {
    const { error: tzError } = await client
      .from('expert_profiles')
      .update({ timezone: timeZone })
      .eq('profile_id', expertId);
    if (tzError) throw tzError;
  }
  const { error: delError } = await client
    .from('availability_windows')
    .delete()
    .eq('expert_profile_id', expertId)
    .eq('kind', kind);
  if (delError) throw delError;
  if (windows.length === 0) return;
  const { error } = await client.from('availability_windows').insert(
    windows.map((w) => ({
      expert_profile_id: expertId,
      weekday: w.weekday,
      start_minute: w.startMinute,
      end_minute: w.endMinute,
      kind,
    })),
  );
  if (error) throw error;
};

// ---------- Availability dates (specific-date one-offs) ----------

export const addAvailabilityDate = async (
  expertId: string,
  input: { date: string; startMinute: number; endMinute: number; blocked?: boolean },
): Promise<void> => {
  const { error } = await sb().from('availability_dates').insert({
    expert_profile_id: expertId,
    date: input.date,
    start_minute: input.startMinute,
    end_minute: input.endMinute,
    blocked: input.blocked ?? false,
  });
  if (error) throw error;
};

export const deleteAvailabilityDate = async (id: string): Promise<void> => {
  const { error } = await sb().from('availability_dates').delete().eq('id', id);
  if (error) throw error;
};

// ---------- Bookings ----------

export const fetchMyBookings = async (userId: string): Promise<Booking[]> => {
  const { data, error } = await sb()
    .from('bookings')
    .select(BOOKING_SELECT)
    .or(`customer_id.eq.${userId},expert_profile_id.eq.${userId}`)
    .order('start_at', { ascending: true });
  if (error) throw error;
  return (data as BookingRow[]).map(mapBooking);
};

export const fetchBooking = async (id: string): Promise<Booking | null> => {
  const { data, error } = await sb()
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapBooking(data as BookingRow) : null;
};

export type CreateBookingInput = {
  customerId: string;
  expertId: string;
  slot: TimeSlot;
  medium: CallMedium;
  priceCents: number;
  callRoomUrl?: string | null;
  customerNote?: string | null;
  kind?: BookingKind;
};

export const createBooking = async (input: CreateBookingInput): Promise<Booking> => {
  // Note: server-side default sets status='requested'. Expert must accept.
  const { data, error } = await sb()
    .from('bookings')
    .insert({
      customer_id: input.customerId,
      expert_profile_id: input.expertId,
      start_at: input.slot.startIso,
      end_at: input.slot.endIso,
      medium: input.medium,
      price_cents: input.priceCents,
      call_room_url: input.callRoomUrl ?? null,
      customer_note: input.customerNote?.trim() || null,
      // The database decides the length, price and status from this.
      kind: input.kind ?? 'session',
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapBooking(data as BookingRow);
};

export const updateBookingStatus = async (id: string, status: BookingStatus): Promise<void> => {
  const { error } = await sb().from('bookings').update({ status }).eq('id', id);
  if (error) throw error;
};

// An Edge Function's own error message is in the response body, not in
// error.message (which is a generic "non-2xx status code").
const functionErrorMessage = async (error: { message: string; context?: unknown }) => {
  if (error.context instanceof Response) {
    const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
    if (body?.error) return body.error;
  }
  return error.message;
};

// "Nobody matches": the customer says what they need and the owner replies.
export const requestExpert = async (input: { need: string; searched?: string }): Promise<void> => {
  const { error } = await sb().functions.invoke('request-expert', { body: input });
  if (error) throw new Error(await functionErrorMessage(error));
};

// The expert's answer goes through the respond-to-booking Edge Function so
// the money always follows the decision: accepting charges the held card,
// declining releases the hold (or refunds a session already paid for).
// The database refuses a hand-made "confirmed" (migration 0022).
const respondToBooking = async (
  id: string,
  action: 'accept' | 'decline',
  declineReason?: DeclineReason,
): Promise<void> => {
  const { error } = await sb().functions.invoke('respond-to-booking', {
    body: { bookingId: id, action, declineReason },
  });
  if (error) throw new Error(await functionErrorMessage(error));
};

export const acceptBooking = (id: string): Promise<void> => respondToBooking(id, 'accept');

export type DeclineReason = 'time' | 'not_a_fit' | 'other';

// Also used when an expert cancels a confirmed session: the customer is
// always made whole. declineReason is optional and shapes the customer's email.
export const declineBooking = (id: string, declineReason?: DeclineReason): Promise<void> =>
  respondToBooking(id, 'decline', declineReason);

// File a no-show report: first report wins (the `is null` filter makes a
// second report a no-op), RLS limits writes to the booking's own parties.
export const reportNoShow = async (bookingId: string, reporterId: string): Promise<void> => {
  const { data, error } = await sb()
    .from('bookings')
    .update({
      no_show_reported_by: reporterId,
      no_show_reported_at: new Date().toISOString(),
    })
    .eq('id', bookingId)
    .is('no_show_reported_by', null)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('This booking already has a report');
};

export const cancelBooking = async (id: string, reason?: string): Promise<void> => {
  const { error } = await sb()
    .from('bookings')
    .update({ status: 'cancelled', cancellation_reason: reason ?? null })
    .eq('id', id);
  if (error) throw error;
};

// How many confirmed sessions this expert has cancelled with less than 24
// hours to go, in the window Palam counts over. The database records each
// one itself (migration 0031); the app cannot write it.
export const fetchMyLateCancellationCount = async (
  userId: string,
  windowDays: number,
): Promise<number> => {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60_000).toISOString();
  const { count, error } = await sb()
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('expert_profile_id', userId)
    .eq('expert_late_cancel', true)
    .gte('cancelled_at', since);
  if (error) throw error;
  return count ?? 0;
};

// ---------- Moving a booking to a new time (migration 0032) ----------
// Every rule (who may move it, the 24-hour cutoff, the limit on moves, whether
// the expert is free) is enforced by these database functions; the messages
// they raise are written for the person to read.

// A customer moves their own confirmed booking to another open time.
export const rescheduleBooking = async (bookingId: string, startIso: string): Promise<void> => {
  const { error } = await sb().rpc('reschedule_booking', {
    p_booking: bookingId,
    p_start: startIso,
  });
  if (error) throw new Error(error.message);
};

// An expert suggests up to three new times. The booking only moves if the
// customer picks one.
export const proposeReschedule = async (bookingId: string, options: string[]): Promise<void> => {
  const { error } = await sb().rpc('propose_reschedule', {
    p_booking: bookingId,
    p_options: options,
  });
  if (error) throw new Error(error.message);
};

// The customer's answer: one of the suggested times, or null to keep the
// original.
export const respondToReschedule = async (
  proposalId: string,
  choiceIso: string | null,
): Promise<void> => {
  const { error } = await sb().rpc('respond_to_reschedule', {
    p_proposal: proposalId,
    p_choice: choiceIso,
  });
  if (error) throw new Error(error.message);
};

// The expert takes an unanswered suggestion back.
export const withdrawReschedule = async (proposalId: string): Promise<void> => {
  const { error } = await sb().rpc('withdraw_reschedule', { p_proposal: proposalId });
  if (error) throw new Error(error.message);
};

// The suggestion waiting on this booking, if there is one. Times that have
// already passed are left out.
export const fetchPendingReschedule = async (
  bookingId: string,
): Promise<RescheduleProposal | null> => {
  const { data, error } = await sb()
    .from('reschedule_proposals')
    .select('id, booking_id, options, created_at')
    .eq('booking_id', bookingId)
    .eq('status', 'pending')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const now = Date.now();
  const options = ((data.options ?? []) as string[])
    .filter((o) => new Date(o).getTime() > now)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  return { id: data.id, bookingId: data.booking_id, options, createdAt: data.created_at };
};

// Pending requests for an expert to act on.
export const fetchPendingRequestsForExpert = async (userId: string): Promise<Booking[]> => {
  const { data, error } = await sb()
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('expert_profile_id', userId)
    .eq('status', 'requested')
    .order('start_at', { ascending: true });
  if (error) throw error;
  return (data as BookingRow[]).map(mapBooking);
};

// When an expert is already taken (start and end only). Row-level security
// hides other customers' bookings, so this goes through the
// expert_busy_times function from migration 0018; without it a customer could
// not see that a slot was gone.
export const fetchExpertBusyTimes = async (
  expertId: string,
): Promise<{ startIso: string; endIso: string }[]> => {
  const { data, error } = await sb().rpc('expert_busy_times', { p_expert_id: expertId });
  if (error) throw error;
  return ((data ?? []) as { start_at: string; end_at: string }[]).map((r) => ({
    startIso: r.start_at,
    endIso: r.end_at,
  }));
};

// The expert's own active bookings (their calendar view).
export const fetchActiveBookingsForExpert = async (
  userId: string,
  sinceIso?: string,
): Promise<Booking[]> => {
  let q = sb()
    .from('bookings')
    .select('*')
    .eq('expert_profile_id', userId)
    .in('status', ['requested', 'confirmed', 'in_progress'])
    .order('start_at', { ascending: true });
  if (sinceIso) q = q.gte('start_at', sinceIso);
  const { data, error } = await q;
  if (error) throw error;
  return (data as BookingRow[]).map(mapBooking);
};

export const updateBookingPaymentStatus = async (
  id: string,
  paymentStatus: PaymentStatus,
): Promise<void> => {
  const { error } = await sb()
    .from('bookings')
    .update({ payment_status: paymentStatus })
    .eq('id', id);
  if (error) throw error;
};

export const fetchMyExpertBookings = async (
  userId: string,
  sinceIso?: string,
): Promise<Booking[]> => {
  let q = sb()
    .from('bookings')
    .select('*')
    .eq('expert_profile_id', userId)
    .order('start_at', { ascending: false });
  if (sinceIso) q = q.gte('start_at', sinceIso);
  const { data, error } = await q;
  if (error) throw error;
  return (data as BookingRow[]).map(mapBooking);
};

// ---------- Reviews ----------

export const fetchReviewsForExpert = async (expertId: string): Promise<Review[]> => {
  const { data, error } = await sb()
    .from('reviews')
    .select('*, profiles(display_name, avatar_url)')
    .eq('expert_profile_id', expertId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as ReviewRow[]).map(mapReview);
};

// The signed-in customer's review of a specific booking (or null).
export const fetchMyReviewForBooking = async (bookingId: string): Promise<Review | null> => {
  const { data, error } = await sb()
    .from('reviews')
    .select('*, profiles(display_name, avatar_url)')
    .eq('booking_id', bookingId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapReview(data as ReviewRow) : null;
};

export type CreateReviewInput = {
  bookingId: string;
  customerId: string;
  expertId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string | null;
};

export const createReview = async (input: CreateReviewInput): Promise<void> => {
  const { error } = await sb()
    .from('reviews')
    .insert({
      booking_id: input.bookingId,
      customer_id: input.customerId,
      expert_profile_id: input.expertId,
      rating: input.rating,
      comment: input.comment ?? null,
    });
  if (error) throw error;
};

// ---------- Messaging ----------

type ConversationRow = {
  id: string;
  customer_id: string;
  expert_profile_id: string;
  last_message_at: string;
  customer_last_read_at: string;
  expert_last_read_at: string;
  created_at: string;
  customer: { display_name: string; avatar_url: string | null } | null;
  expert: {
    profile_id: string;
    profiles: { display_name: string; avatar_url: string | null } | null;
  } | null;
  messages: { body: string; created_at: string; sender_id: string }[];
};

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

const CONVERSATION_SELECT = `
  id, customer_id, expert_profile_id, last_message_at,
  customer_last_read_at, expert_last_read_at, created_at,
  customer:profiles!conversations_customer_id_fkey(display_name, avatar_url),
  expert:expert_profiles!conversations_expert_profile_id_fkey(
    profile_id, profiles(display_name, avatar_url)
  ),
  messages(body, created_at, sender_id)
`;

const mapConversation = (row: ConversationRow, viewerId: string): Conversation => {
  const viewerIsCustomer = row.customer_id === viewerId;
  const otherName = viewerIsCustomer
    ? (row.expert?.profiles?.display_name ?? 'Expert')
    : (row.customer?.display_name ?? 'Customer');
  const otherAvatar = viewerIsCustomer
    ? (row.expert?.profiles?.avatar_url ?? null)
    : (row.customer?.avatar_url ?? null);
  const last = row.messages?.[0] ?? null;
  const myReadPointer = viewerIsCustomer ? row.customer_last_read_at : row.expert_last_read_at;
  const unread = Boolean(last && last.sender_id !== viewerId && last.created_at > myReadPointer);
  return {
    id: row.id,
    customerId: row.customer_id,
    expertId: row.expert_profile_id,
    otherPartyName: otherName,
    otherPartyAvatarUrl: otherAvatar,
    lastMessageAt: row.last_message_at,
    lastMessageBody: last?.body ?? null,
    lastMessageSenderId: last?.sender_id ?? null,
    unread,
  };
};

const mapMessage = (row: MessageRow): Message => ({
  id: row.id,
  conversationId: row.conversation_id,
  senderId: row.sender_id,
  body: row.body,
  createdAt: row.created_at,
});

export const fetchConversations = async (viewerId: string): Promise<Conversation[]> => {
  const { data, error } = await sb()
    .from('conversations')
    .select(CONVERSATION_SELECT)
    .or(`customer_id.eq.${viewerId},expert_profile_id.eq.${viewerId}`)
    .order('last_message_at', { ascending: false })
    .order('created_at', { referencedTable: 'messages', ascending: false })
    .limit(1, { referencedTable: 'messages' });
  if (error) throw error;
  return (data as unknown as ConversationRow[]).map((r) => mapConversation(r, viewerId));
};

export const fetchConversation = async (
  id: string,
  viewerId: string,
): Promise<Conversation | null> => {
  const { data, error } = await sb()
    .from('conversations')
    .select(CONVERSATION_SELECT)
    .eq('id', id)
    .order('created_at', { referencedTable: 'messages', ascending: false })
    .limit(1, { referencedTable: 'messages' })
    .maybeSingle();
  if (error) throw error;
  return data ? mapConversation(data as unknown as ConversationRow, viewerId) : null;
};

// One conversation per customer↔expert pair, created on first contact.
export const getOrCreateConversation = async (
  customerId: string,
  expertId: string,
): Promise<string> => {
  const client = sb();
  const { data: existing, error: findError } = await client
    .from('conversations')
    .select('id')
    .eq('customer_id', customerId)
    .eq('expert_profile_id', expertId)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) return existing.id;
  const { data, error } = await client
    .from('conversations')
    .insert({ customer_id: customerId, expert_profile_id: expertId })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
};

export const fetchMessages = async (conversationId: string): Promise<Message[]> => {
  const { data, error } = await sb()
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data as MessageRow[]).map(mapMessage);
};

export const sendMessage = async (
  conversationId: string,
  senderId: string,
  body: string,
): Promise<void> => {
  const { error } = await sb().from('messages').insert({
    conversation_id: conversationId,
    sender_id: senderId,
    body,
  });
  if (error) throw error;
};

export const markConversationRead = async (
  conversationId: string,
  viewerIsCustomer: boolean,
): Promise<void> => {
  const patch = viewerIsCustomer
    ? { customer_last_read_at: new Date().toISOString() }
    : { expert_last_read_at: new Date().toISOString() };
  const { error } = await sb().from('conversations').update(patch).eq('id', conversationId);
  if (error) throw error;
};

// ---------- Reminder settings and push tokens (migration 0019) ----------

export type NotificationPrefs = {
  emailReminders: boolean;
  smsReminders: boolean;
  // E.164, e.g. +14155550123. Private: only the owner can read it.
  phone: string | null;
  // true once the number was proven with a texted code (migration 0028).
  phoneVerified?: boolean;
};

// No row yet means the defaults: email on, texts off.
export const fetchMyNotificationPrefs = async (userId: string): Promise<NotificationPrefs> => {
  const { data, error } = await sb()
    .from('notification_prefs')
    .select('email_reminders, sms_reminders, phone, phone_verified_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return {
    emailReminders: data?.email_reminders ?? true,
    smsReminders: data?.sms_reminders ?? false,
    phone: data?.phone ?? null,
    phoneVerified: Boolean(data?.phone && data?.phone_verified_at),
  };
};

// ---------- Verified mobile number (migration 0028) ----------

export type AppConfig = {
  // While true, a customer needs a verified mobile number to book.
  phoneVerificationRequired: boolean;
  // An expert is paused at this many late cancellations within this many days.
  lateCancelPauseCount: number;
  lateCancelWindowDays: number;
  // How many times one booking can be moved to a new time.
  maxReschedules: number;
  // An expert is paid this many hours after a session's scheduled finish.
  payoutHoldHours: number;
};

export const DEFAULT_APP_CONFIG: AppConfig = {
  phoneVerificationRequired: false,
  lateCancelPauseCount: 2,
  lateCancelWindowDays: 90,
  maxReschedules: 2,
  payoutHoldHours: 48,
};

// The owner's switches. If they cannot be read, nothing extra is required:
// the database still enforces the rule, so this only decides what to show.
export const fetchAppConfig = async (): Promise<AppConfig> => {
  const { data, error } = await sb()
    .from('app_config')
    .select(
      'phone_verification_required, late_cancel_pause_count, late_cancel_window_days, max_reschedules, payout_hold_hours',
    )
    .maybeSingle();
  if (error || !data) return DEFAULT_APP_CONFIG;
  return {
    phoneVerificationRequired: Boolean(data.phone_verification_required),
    lateCancelPauseCount: data.late_cancel_pause_count ?? DEFAULT_APP_CONFIG.lateCancelPauseCount,
    lateCancelWindowDays: data.late_cancel_window_days ?? DEFAULT_APP_CONFIG.lateCancelWindowDays,
    maxReschedules: data.max_reschedules ?? DEFAULT_APP_CONFIG.maxReschedules,
    payoutHoldHours: data.payout_hold_hours ?? DEFAULT_APP_CONFIG.payoutHoldHours,
  };
};

export const sendPhoneCode = async (phone: string): Promise<void> => {
  const { error } = await sb().functions.invoke('verify-phone', {
    body: { action: 'send', phone },
  });
  if (error) throw new Error(await functionErrorMessage(error));
};

export const checkPhoneCode = async (phone: string, code: string): Promise<void> => {
  const { error } = await sb().functions.invoke('verify-phone', {
    body: { action: 'check', phone, code },
  });
  if (error) throw new Error(await functionErrorMessage(error));
};

export const saveMyNotificationPrefs = async (
  userId: string,
  prefs: NotificationPrefs,
): Promise<void> => {
  const wantsSms = prefs.smsReminders && Boolean(prefs.phone);
  const { error } = await sb()
    .from('notification_prefs')
    .upsert({
      user_id: userId,
      email_reminders: prefs.emailReminders,
      sms_reminders: wantsSms,
      phone: prefs.phone,
      // The consent box is the switch itself, so record when it was turned on.
      sms_consent_at: wantsSms ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    });
  if (error) throw error;
};

export const savePushToken = async (
  userId: string,
  token: string,
  platform: string,
): Promise<void> => {
  const { error } = await sb()
    .from('push_tokens')
    .upsert({ token, user_id: userId, platform, updated_at: new Date().toISOString() });
  if (error) throw error;
};

// ---------- Notifications in the browser (migration 0029) ----------

// A browser's push subscription: where to send, and the keys to encrypt with.
export type WebPushSubscription = { endpoint: string; p256dh: string; auth: string };

export const savePushSubscription = async (
  userId: string,
  subscription: WebPushSubscription,
): Promise<void> => {
  const { error } = await sb().from('push_tokens').upsert({
    token: subscription.endpoint,
    user_id: userId,
    platform: 'web',
    p256dh: subscription.p256dh,
    auth: subscription.auth,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
};

// Row level security limits this to the signed-in person's own devices.
export const deletePushToken = async (token: string): Promise<void> => {
  const { error } = await sb().from('push_tokens').delete().eq('token', token);
  if (error) throw error;
};

// The server's public key, which a browser needs before it can subscribe.
export const fetchPushPublicKey = async (): Promise<string> => {
  const { data, error } = await sb().functions.invoke('push', { body: { action: 'key' } });
  if (error) throw new Error(await functionErrorMessage(error));
  const key = (data as { publicKey?: string } | null)?.publicKey;
  if (!key) throw new Error('Notifications are not set up yet.');
  return key;
};

// Sends a test notification to the signed-in person's own devices. Resolves
// to how many devices took it.
export const sendTestPush = async (): Promise<number> => {
  const { data, error } = await sb().functions.invoke('push', { body: { action: 'test' } });
  if (error) throw new Error(await functionErrorMessage(error));
  return (data as { delivered?: number } | null)?.delivered ?? 0;
};

// The time zone this device is in, so emails and notifications can state
// times the way this person reads them. Only the zone is written; the other
// reminder settings on the row are left as they are.
export const saveMyTimezone = async (userId: string, timezone: string): Promise<void> => {
  const { error } = await sb()
    .from('notification_prefs')
    .upsert({ user_id: userId, timezone }, { onConflict: 'user_id' });
  if (error) throw error;
};

// ---------- Reporting and blocking ----------

export type ReportReason = 'harassment' | 'inappropriate' | 'scam' | 'safety' | 'other';

export type SendReportInput = {
  // The person the report is about (for a review, whoever wrote it).
  reportedUserId: string | null;
  reviewId?: string | null;
  bookingId?: string | null;
  reason: ReportReason;
  details?: string;
};

// Tells Palam about a person or a review. The owner is emailed at once
// (migration 0035). The database fills in who sent it.
export const sendReport = async (input: SendReportInput): Promise<void> => {
  const { error } = await sb()
    .from('reports')
    .insert({
      reported_user_id: input.reportedUserId,
      review_id: input.reviewId ?? null,
      booking_id: input.bookingId ?? null,
      reason: input.reason,
      details: input.details?.trim() ? input.details.trim().slice(0, 1000) : null,
    });
  if (error) throw error;
};

export type BlockedPerson = { userId: string; name: string; since: string };

// Everyone the signed-in person has blocked. Row-level security returns only
// their own blocks.
export const fetchMyBlocks = async (): Promise<BlockedPerson[]> => {
  const { data, error } = await sb()
    .from('blocks')
    .select('blocked_id, created_at, blocked:profiles!blocks_blocked_id_fkey(display_name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (
    (data ?? []) as unknown as {
      blocked_id: string;
      created_at: string;
      blocked: { display_name: string | null } | null;
    }[]
  ).map((row) => ({
    userId: row.blocked_id,
    name: row.blocked?.display_name ?? 'Someone',
    since: row.created_at,
  }));
};

export const blockUser = async (userId: string): Promise<void> => {
  const { error } = await sb()
    .from('blocks')
    .upsert({ blocked_id: userId }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true });
  if (error) throw error;
};

export const unblockUser = async (userId: string): Promise<void> => {
  const { error } = await sb().from('blocks').delete().eq('blocked_id', userId);
  if (error) throw error;
};
