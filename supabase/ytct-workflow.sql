-- Run once. Fail atomically if a name already belongs to another app.
begin;
create table public.ytct_exclusions (
 channel_key text not null, token text not null, primary key(channel_key,token)
);
create table public.ytct_preferences (
 channel_key text primary key, enabled boolean not null default true,
 notes text not null default '' check(length(notes)<=1200),
 muted text[] not null default '{}'
);
create table public.ytct_samples (
 channel_key text not null, reply_key text not null, video_key text not null,
 kind text not null check(kind in ('manual','accepted','edited')),
 baseline jsonb, features jsonb not null, changes jsonb not null,
 saved_at timestamptz not null default now(), primary key(channel_key,reply_key)
);
create index ytct_samples_recent on public.ytct_samples(channel_key,saved_at desc);
create index ytct_samples_video on public.ytct_samples(channel_key,video_key,saved_at desc);
alter table public.ytct_exclusions enable row level security;
alter table public.ytct_preferences enable row level security;
alter table public.ytct_samples enable row level security;
revoke all on public.ytct_exclusions, public.ytct_preferences, public.ytct_samples from public,anon,authenticated;
grant select,insert,update,delete on public.ytct_exclusions, public.ytct_preferences, public.ytct_samples to service_role;
notify pgrst, 'reload schema';
commit;
