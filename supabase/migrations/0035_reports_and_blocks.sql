-- 0035_reports_and_blocks
-- Two things anyone on Palam can do about another person:
--
--   Report  tell Palam about a person or a review. The owner is emailed at
--           once and decides what to do (the App Store and Google Play both
--           expect reports of objectionable content to be acted on within
--           24 hours).
--   Block   stop seeing someone, and stop either of you booking the other.
--
-- Safe to re-run.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  -- The person the report is about (for a review, the person who wrote it).
  reported_user_id uuid references public.profiles(id) on delete set null,
  review_id uuid references public.reviews(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  reason text not null check (reason in ('harassment', 'inappropriate', 'scam', 'safety', 'other')),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists reports_reporter_idx on public.reports (reporter_id, created_at desc);

alter table public.reports enable row level security;

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid());

-- People can see what they themselves reported, and nothing else.
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated
  using (reporter_id = auth.uid());

revoke all on public.reports from anon;
revoke update, delete on public.reports from authenticated;

-- No more than ten reports from one person in a day, and the status is
-- always Palam's to set.
create or replace function public.guard_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today integer;
begin
  if current_user in ('anon', 'authenticated') then
    new.reporter_id := auth.uid();
    new.status := 'open';
    select count(*) into v_today
    from public.reports
    where reporter_id = auth.uid()
      and created_at > now() - interval '1 day';
    if v_today >= 10 then
      raise exception 'You have sent a lot of reports today. Write to info@palamapp.com if there is more to tell us.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_report on public.reports;
create trigger guard_report
  before insert on public.reports
  for each row
  execute function public.guard_report();

revoke execute on function public.guard_report() from public, anon, authenticated;

-- The owner is told the moment a report comes in.
create or replace function public.notify_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform net.http_post(
    url := 'https://dthpwxpxjhbsgzcjnept.supabase.co/functions/v1/lifecycle-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'palam_webhook_secret')
    ),
    body := jsonb_build_object(
      'type', tg_op,
      'table', 'reports',
      'schema', 'public',
      'record', to_jsonb(new),
      'old_record', null
    )
  );
  return new;
end;
$$;

drop trigger if exists reports_notify on public.reports;
create trigger reports_notify
  after insert on public.reports
  for each row
  execute function public.notify_report();

revoke execute on function public.notify_report() from public, anon, authenticated;

-- Blocks. One row: "blocker does not want anything to do with blocked".
create table if not exists public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

-- Only the person who blocked can see, make or lift their blocks. The person
-- who was blocked is never told.
drop policy if exists "blocks_own" on public.blocks;
create policy "blocks_own" on public.blocks
  for all to authenticated
  using (blocker_id = auth.uid())
  with check (blocker_id = auth.uid());

revoke all on public.blocks from anon;

-- Neither of two people can book the other while either has blocked the
-- other. The message does not say who blocked whom.
create or replace function public.refuse_blocked_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = new.customer_id and b.blocked_id = new.expert_profile_id)
       or (b.blocker_id = new.expert_profile_id and b.blocked_id = new.customer_id)
  ) then
    raise exception 'This expert is not available to book.';
  end if;
  return new;
end;
$$;

drop trigger if exists refuse_blocked_booking on public.bookings;
create trigger refuse_blocked_booking
  before insert on public.bookings
  for each row
  execute function public.refuse_blocked_booking();

revoke execute on function public.refuse_blocked_booking() from public, anon, authenticated;

-- The owner, from the SQL editor:
--   Open reports, newest first:
--     select r.created_at, r.reason, r.details, reporter.display_name as from_whom,
--            reported.display_name as about, r.review_id, r.booking_id, r.id
--     from public.reports r
--     left join public.profiles reporter on reporter.id = r.reporter_id
--     left join public.profiles reported on reported.id = r.reported_user_id
--     where r.status = 'open' order by r.created_at desc;
--   Close one once dealt with:
--     update public.reports set status = 'closed' where id = '<report id>';
--   Remove a review:
--     delete from public.reviews where id = '<review id>';
