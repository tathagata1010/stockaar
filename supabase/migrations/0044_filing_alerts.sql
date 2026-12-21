-- Corporate filing alerts: extend alert_notifications.kind to allow 'filing'.
-- The 'filing' kind reuses the existing news_url_hash column generically as a
-- content hash (hash of the NSE filing id instead of a news URL) — same
-- per-alert dedup semantics, no new column needed.

alter table public.alert_notifications drop constraint if exists alert_notifications_kind_check;
alter table public.alert_notifications
  add constraint alert_notifications_kind_check check (kind in ('price','move','volume','news','filing'));
