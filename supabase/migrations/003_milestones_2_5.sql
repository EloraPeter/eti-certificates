-- REVIEW DRAFT ONLY — DO NOT APPLY.
-- ETI Certificates M2–M5: external programme participants, template
-- references, historical snapshots, email claims, and randomized codes.
--
-- This review draft is based on the checked-in migrations 001/002 and the
-- checked-in ETI-cohort migrations 001–014. It has not been run or tested
-- against the live Supabase project. Review live schema and backup first.

begin;

-- One central certificate programme for either a cohort or an external
-- event. Existing cohort rows are represented here without changing them.
create table if not exists certificate_programs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  program_kind text not null check (program_kind in ('cohort', 'external')),
  cohort_id uuid references cohorts (id) on delete cascade,
  starts_on date,
  ends_on date,
  instructor_name text,
  instructor_signature_path text,
  include_instructor_signature boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint certificate_programs_kind_cohort_check check (
    (program_kind = 'cohort' and cohort_id is not null)
    or (program_kind = 'external' and cohort_id is null)
  )
);

create unique index if not exists certificate_programs_cohort_uidx
  on certificate_programs (cohort_id) where cohort_id is not null;
alter table certificate_programs
  add constraint certificate_programs_id_cohort_key unique (id, cohort_id);
alter table certificate_programs enable row level security;

-- Stable codes are derived from the existing cohort UUID; this does not
-- change cohort names, IDs, registrations, or issued certificates.
insert into certificate_programs (code, name, program_kind, cohort_id, starts_on)
select 'COHORT-' || replace(c.id::text, '-', ''), c.name, 'cohort', c.id, c.starts_on
from cohorts c
on conflict do nothing;

-- Cohorts can be created by ETI-cohort after this migration. Keep their
-- certificate programme available automatically, including for older clients
-- that do not send a program_id when they create a request or certificate.
create or replace function ensure_cohort_certificate_program(p_cohort_id uuid)
returns uuid language plpgsql as $$
declare
  v_program_id uuid;
begin
  select id into v_program_id from certificate_programs where cohort_id = p_cohort_id;
  if v_program_id is null then
    insert into certificate_programs (code, name, program_kind, cohort_id, starts_on)
    select 'COHORT-' || replace(id::text, '-', ''), name, 'cohort', id, starts_on
    from cohorts where id = p_cohort_id
    on conflict (cohort_id) where cohort_id is not null do nothing;
    select id into v_program_id from certificate_programs where cohort_id = p_cohort_id;
  end if;
  return v_program_id;
end;
$$;

create or replace function create_cohort_certificate_program()
returns trigger language plpgsql as $$
begin
  perform ensure_cohort_certificate_program(new.id);
  update certificate_programs
  set name = new.name, starts_on = new.starts_on
  where cohort_id = new.id;
  return new;
end;
$$;

drop trigger if exists cohorts_create_certificate_program on cohorts;
create trigger cohorts_create_certificate_program
  after insert on cohorts for each row
  execute function create_cohort_certificate_program();
drop trigger if exists cohorts_sync_certificate_program on cohorts;
create trigger cohorts_sync_certificate_program
  after update of name, starts_on on cohorts for each row
  execute function create_cohort_certificate_program();

-- Template paths refer to versioned assets shipped by this certificate app,
-- not arbitrary remote URLs. Issued snapshots retain the path and version.
alter table certificate_types
  add column if not exists template_path text,
  add column if not exists template_version text not null default 'legacy-v1';

insert into certificate_programs (
  code, name, program_kind, starts_on, ends_on,
  instructor_name, include_instructor_signature, is_active
)
values (
  'AI-AGENT-MASTERCLASS-2026',
  'Free 3-Day AI Agent Masterclass: Build Your Own AI Agent',
  'external', '2026-12-18', '2026-12-20',
  null, false, true
)
on conflict (code) do nothing;

insert into certificate_types (code, name, description, template_path, template_version, is_active)
values (
  'AI-AGENT-COMPLETION-2026',
  'Certificate of Completion',
  'Completion of the Free 3-Day AI Agent Masterclass: Build Your Own AI Agent',
  '/certificate-templates/eti-master-v1.png', 'eti-master-v1', true
)
on conflict (code) do update set
  template_path = excluded.template_path,
  template_version = excluded.template_version;

create table if not exists external_import_batches (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references certificate_programs (id) on delete restrict,
  imported_by text not null,
  source_filename text,
  source_sha256 text,
  status text not null default 'reviewing'
    check (status in ('reviewing', 'committed', 'failed')),
  rows_total integer not null default 0 check (rows_total >= 0),
  rows_valid integer not null default 0 check (rows_valid >= 0),
  rows_invalid integer not null default 0 check (rows_invalid >= 0),
  rows_duplicate integer not null default 0 check (rows_duplicate >= 0),
  created_at timestamptz not null default now(),
  committed_at timestamptz
);
alter table external_import_batches enable row level security;

create table if not exists external_participants (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references certificate_programs (id) on delete restrict,
  import_batch_id uuid references external_import_batches (id) on delete set null,
  full_name text not null,
  certificate_display_name text,
  display_name_reviewed_by text,
  display_name_reviewed_at timestamptz,
  email text not null,
  email_normalized text generated always as (lower(btrim(email))) stored,
  registration_verified boolean not null default false,
  attendance_day_1 boolean,
  attendance_day_2 boolean,
  attendance_day_3 boolean,
  assignment_day_1 boolean,
  assignment_day_2 boolean,
  assignment_day_3 boolean,
  day_3_feedback_completed boolean,
  eligibility_status text not null default 'needs_review'
    check (eligibility_status in ('needs_review', 'ineligible', 'eligible', 'approved')),
  eligibility_reviewed_by text,
  eligibility_reviewed_at timestamptz,
  eligibility_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, email_normalized),
  unique (program_id, id),
  constraint external_participants_display_name_review_check check (
    certificate_display_name is null or (
      char_length(btrim(certificate_display_name)) between 2 and 120
      and display_name_reviewed_by is not null and display_name_reviewed_at is not null
    )
  ),
  constraint external_participants_eligibility_evidence_check check (
    eligibility_status not in ('eligible', 'approved')
    or (registration_verified is true
      and attendance_day_1 is true and attendance_day_2 is true
      and attendance_day_3 is true
      and assignment_day_1 is true and assignment_day_2 is true
      and assignment_day_3 is true
      and day_3_feedback_completed is true)
  )
);
create index if not exists external_participants_program_idx
  on external_participants (program_id);
create index if not exists external_participants_status_idx
  on external_participants (eligibility_status);
alter table external_participants enable row level security;

drop trigger if exists external_participants_set_updated_at on external_participants;
create trigger external_participants_set_updated_at
  before update on external_participants
  for each row execute function set_updated_at();

-- Extend the existing request model rather than replacing cohort rows.
alter table certification_requests
  alter column student_id drop not null,
  alter column cohort_id drop not null,
  add column if not exists external_participant_id uuid references external_participants (id) on delete restrict,
  add column if not exists program_id uuid references certificate_programs (id) on delete restrict,
  add column if not exists eligibility_checked boolean not null default false;

create or replace function attach_cohort_certificate_program()
returns trigger language plpgsql as $$
begin
  if new.program_id is null and new.cohort_id is not null then
    new.program_id := ensure_cohort_certificate_program(new.cohort_id);
  end if;
  return new;
end;
$$;

drop trigger if exists certification_requests_attach_program on certification_requests;
create trigger certification_requests_attach_program
  before insert or update on certification_requests for each row
  execute function attach_cohort_certificate_program();

update certification_requests r
set program_id = p.id
from certificate_programs p
where r.program_id is null and p.cohort_id = r.cohort_id;

alter table certification_requests alter column program_id set not null;
alter table certification_requests
  add constraint certification_requests_recipient_context_check check (
    (student_id is not null and cohort_id is not null and external_participant_id is null)
    or (student_id is null and cohort_id is null and external_participant_id is not null)
  );
alter table certification_requests
  add constraint certification_requests_program_cohort_fk
    foreign key (program_id, cohort_id)
    references certificate_programs (id, cohort_id) on delete restrict,
  add constraint certification_requests_program_external_participant_fk
    foreign key (program_id, external_participant_id)
    references external_participants (program_id, id) on delete restrict;

create unique index if not exists certification_requests_external_active_uidx
  on certification_requests (external_participant_id, certificate_type_id)
  where external_participant_id is not null
    and status not in ('rejected', 'cancelled');

-- Extend issued records. Existing records keep their identifiers and PDFs;
-- snapshots are nullable for legacy rows and are required by new issuer code.
alter table certificates
  alter column certification_request_id drop not null,
  alter column student_id drop not null,
  alter column cohort_id drop not null,
  add column if not exists program_id uuid references certificate_programs (id) on delete restrict,
  add column if not exists external_participant_id uuid references external_participants (id) on delete restrict,
  add column if not exists certificate_snapshot jsonb;

drop trigger if exists certificates_attach_program on certificates;
create trigger certificates_attach_program
  before insert or update on certificates for each row
  execute function attach_cohort_certificate_program();

update certificates c
set program_id = p.id
from certificate_programs p
where c.program_id is null and p.cohort_id = c.cohort_id;

alter table certificates alter column program_id set not null;
alter table certificates
  add constraint certificates_recipient_context_check check (
    (student_id is not null and cohort_id is not null and external_participant_id is null)
    or (student_id is null and cohort_id is null and external_participant_id is not null)
  );
alter table certificates
  add constraint certificates_program_cohort_fk
    foreign key (program_id, cohort_id)
    references certificate_programs (id, cohort_id) on delete restrict,
  add constraint certificates_program_external_participant_fk
    foreign key (program_id, external_participant_id)
    references external_participants (program_id, id) on delete restrict;

create unique index if not exists certificates_external_participant_type_uidx
  on certificates (external_participant_id, certificate_type_id)
  where external_participant_id is not null;

create index if not exists certificates_external_participant_idx
  on certificates (external_participant_id)
  where external_participant_id is not null;

-- The number remains human-readable and unique, while its five-digit suffix
-- is now random. Existing values are never rewritten. The existing UNIQUE
-- constraint remains authoritative; the issuer must retry only a number
-- collision, with a bounded retry count. The verification token stays random
-- and separate. A five-digit suffix from 00001–99999 has a maximum of
-- 99,999 values per year.
create or replace function generate_certificate_identifiers()
returns trigger as $$
declare
  v_year integer;
  v_bytes bytea;
  v_random bigint;
  v_suffix integer;
begin
  if new.certificate_number is null then
    v_year := extract(year from now())::integer;
    v_bytes := gen_random_bytes(4);
    v_random := get_byte(v_bytes, 0)::bigint * 16777216
      + get_byte(v_bytes, 1)::bigint * 65536
      + get_byte(v_bytes, 2)::bigint * 256
      + get_byte(v_bytes, 3)::bigint;
    v_suffix := (v_random % 99999)::integer + 1;
    new.certificate_number := 'ETI-CERT-' || v_year::text || '-'
      || lpad(v_suffix::text, 5, '0');
  end if;

  if new.verification_token is null then
    new.verification_token := encode(gen_random_bytes(16), 'hex');
  end if;
  return new;
end;
$$ language plpgsql;

-- Recipient claim credentials and preview-test sends are separate from
-- the public verification token. Store only token hashes. Test runs are
-- excluded from certificates and from the official code sequence.
create table if not exists certificate_email_test_runs (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references certificate_programs (id) on delete restrict,
  recipient_email text not null,
  token_hash text not null unique,
  preview_pdf_path text not null,
  expires_at timestamptz not null,
  sent_at timestamptz,
  consumed_at timestamptz,
  approved_at timestamptz,
  approved_by text,
  provider_message_id text,
  delivery_error_code text,
  created_at timestamptz not null default now()
);
alter table certificate_email_test_runs enable row level security;
create index if not exists certificate_email_test_runs_program_created_idx
  on certificate_email_test_runs (program_id, created_at desc);

create table if not exists certificate_claims (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references certificates (id) on delete restrict,
  recipient_email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  invalidated_at timestamptz,
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'sent', 'failed')),
  provider_message_id text,
  delivery_error_code text,
  created_at timestamptz not null default now()
);
create index if not exists certificate_claims_certificate_idx
  on certificate_claims (certificate_id, created_at desc);
alter table certificate_claims enable row level security;
create index if not exists certificate_claims_sent_certificate_idx
  on certificate_claims (certificate_id) where delivery_status = 'sent';

-- Test renders can be repeated. Bulk sending requires approval of the latest
-- test run for the programme.

commit;

-- Application implementation is in the matching release branch. Before applying,
-- review this SQL and confirm the live Supabase schema and backup plan. Do not run
-- it from the app or deployment pipeline without Elora's explicit approval.
