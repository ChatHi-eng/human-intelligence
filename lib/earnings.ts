import { PLATFORM_FEE_PCT } from '@/constants/business';
import type { Booking, EarningsBucket } from '@/types/booking';

// What an expert has EARNED: sessions that have taken place and were paid
// for. A card that is only on hold, a session still to come and a session
// the expert missed are not earnings.
//
// Earned money is then either waiting (held in the expert's Stripe balance
// until 48 hours after the session) or paid out (sent to their bank).

// The expert's share of one booking: the price less Palam's fee. The fee
// actually taken is on the booking; the percentage is the fallback for
// bookings from before it was recorded.
export const shareOf = (b: Pick<Booking, 'priceCents' | 'applicationFeeCents'>): number =>
  b.applicationFeeCents !== null
    ? b.priceCents - b.applicationFeeCents
    : Math.floor(b.priceCents * (1 - PLATFORM_FEE_PCT));

export const isEarned = (b: Booking, now: Date = new Date()): boolean =>
  b.paymentStatus === 'captured' &&
  b.attendanceOutcome !== 'expert_no_show' &&
  new Date(b.slot.endIso).getTime() <= now.getTime();

const WAITING = ['held', 'approved', 'releasing', 'on_hold'];

const startOfDay = (d: Date) => {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

export const computeEarningsBuckets = (bookings: Booking[], now: Date = new Date()): EarningsBucket[] => {
  const today = startOfDay(now);
  const startOfWeek = new Date(today);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const earned = bookings.filter((b) => isEarned(b, now));

  const bucket = (label: string, since: Date): EarningsBucket => {
    const items = earned.filter((b) => new Date(b.slot.startIso) >= since);
    const sum = (list: Booking[]) => list.reduce((total, b) => total + shareOf(b), 0);
    return {
      periodLabel: label,
      startIso: since.toISOString(),
      endIso: now.toISOString(),
      grossCents: items.reduce((total, b) => total + b.priceCents, 0),
      payoutCents: sum(items),
      waitingCents: sum(items.filter((b) => WAITING.includes(b.payoutState ?? ''))),
      paidOutCents: sum(items.filter((b) => b.payoutState === 'released')),
      bookingCount: items.length,
    };
  };

  return [
    bucket('Today', today),
    bucket('This week', startOfWeek),
    bucket('This month', startOfMonth),
  ];
};

// What was earned on each of the last `days` days, in dollars-and-cents
// units of one cent, oldest first.
export const computeDailyEarningsSeries = (bookings: Booking[], days: number, now: Date = new Date()): number[] => {
  const today = startOfDay(now).getTime();
  const result = new Array(days).fill(0) as number[];
  bookings
    .filter((b) => isEarned(b, now))
    .forEach((b) => {
      const day = startOfDay(new Date(b.slot.startIso)).getTime();
      const daysAgo = Math.floor((today - day) / 86_400_000);
      if (daysAgo >= 0 && daysAgo < days) {
        const idx = days - 1 - daysAgo;
        result[idx] = (result[idx] ?? 0) + shareOf(b);
      }
    });
  return result;
};
