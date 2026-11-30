-- A 4-digit PIN on every new share link (Chris, 2026-11-30: "Add the pin on share links").
-- The owner texts the link and the PIN together; the customer types the PIN before the photos
-- show. Jobs made before this keep working without a PIN (share_pin null).
-- Failed tries are counted per job; after 10 the job locks for 15 minutes.

alter table job_photos.jobs
  add column share_pin text check (share_pin is null or share_pin ~ '^[0-9]{4}$'),
  add column share_pin_failures integer not null default 0 check (share_pin_failures >= 0),
  add column share_pin_locked_until timestamptz;

comment on column job_photos.jobs.share_pin is
  'PIN the customer types to open the share page. Null for jobs shared before PINs existed.';
