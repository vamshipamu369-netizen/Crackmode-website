-- Idempotency records for admin email notifications.
-- Only the Supabase service role should access this table.
create table if not exists public.admin_email_notifications (
  request_type text not null check (request_type in ('course_enquiry','contact_enquiry','exam_application')),
  request_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (request_type, request_id)
);
alter table public.admin_email_notifications enable row level security;
revoke all on public.admin_email_notifications from anon, authenticated;
