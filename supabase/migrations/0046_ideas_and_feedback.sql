-- What people tell us, and what they vote for. Only our own server reads or writes either table:
-- no visitor or signed-in person can reach them with the public key. Safe to run twice.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- The page they were on, without anything after a "?".
  page text not null check (char_length(page) between 1 and 200),
  words text not null check (char_length(words) between 1 and 2000),
  -- Only when they want an answer.
  email text check (char_length(email) <= 254)
);
create index if not exists feedback_newest on public.feedback (created_at desc);

create table if not exists public.idea_votes (
  -- An id from lib/ideas.ts.
  idea text not null check (char_length(idea) between 1 and 40),
  -- A random number the browser made up when it first voted. It says nothing about who it is.
  device uuid not null,
  created_at timestamptz not null default now(),
  primary key (idea, device)
);

alter table public.feedback enable row level security;
alter table public.idea_votes enable row level security;
revoke all on public.feedback, public.idea_votes from anon, authenticated;

create or replace function public.idea_counts() returns table (idea text, votes bigint)
language sql stable set search_path = '' as $$
  select v.idea, count(*) from public.idea_votes v group by v.idea;
$$;
revoke execute on function public.idea_counts() from public, anon, authenticated;
grant execute on function public.idea_counts() to service_role;
