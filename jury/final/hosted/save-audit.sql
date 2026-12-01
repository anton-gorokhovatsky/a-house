-- Apply after backup-login.sql. Only the authenticated HTTP save is audited.
begin;

create schema if not exists jury_admin;

create table jury_admin.save_events (
  id bigint generated always as identity primary key,
  received_at timestamptz not null,
  member_id uuid not null,
  work_id text,
  requested_revision integer,
  saved_revision integer,
  http_status integer not null check (http_status between 200 and 599),
  sqlstate text
);
alter table jury_admin.save_events enable row level security;
revoke all on jury_admin.save_events from public, anon, authenticated, service_role;

create view jury_admin.save_attempts with (security_invoker = true) as
select e.id as "Номер попытки", e.received_at at time zone 'Europe/Moscow' as "Время (МСК)",
  split_part(u.email, '@', 1) as "Логин жюри", w.title as "Работа",
  case when e.http_status = 200 then 'Сохранено'
    when e.http_status < 500 then 'Отклонено' else 'Ошибка сервера' end as "Результат",
  e.http_status as "HTTP", e.sqlstate as "Код ошибки", e.requested_revision as "Версия при отправке",
  e.saved_revision as "Сохранённая версия", v.is_test as "Тестовая запись"
from jury_admin.save_events e
left join auth.users u on u.id = e.member_id
left join public.jury_works w on w.id = e.work_id
left join public.jury_final_voters v on v.user_id = e.member_id;
revoke all on jury_admin.save_attempts from public, anon, authenticated, service_role;

-- Preserve the existing save implementations. The nominations variant calls the
-- private score save so a browser request records just one outcome.
create or replace function jury_admin.save_ballot_row(p_rubric text, p_work_id text, p_answers jsonb, p_comment text, p_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  juror uuid := public.jury_member_id();
  is_technical boolean;
  ctl public.jury_final_control%rowtype;
  previous public.jury_final_ballots%rowtype;
  saved public.jury_final_ballots%rowtype;
begin
  select technical into is_technical from public.jury_final_voters where user_id = juror for update;
  if not found then raise sqlstate '42501' using message = 'Voting access required'; end if;
  select * into strict ctl from public.jury_final_control where singleton for share;
  if p_rubric is distinct from ctl.active_rubric then raise sqlstate 'PT412' using message = 'RUBRIC_CHANGED'; end if;
  if not ctl.accepting then raise sqlstate 'PT403' using message = 'VOTING_CLOSED'; end if;
  if not exists (select 1 from public.jury_works where id = p_work_id) then
    raise sqlstate 'PT404' using message = 'Unknown work';
  end if;
  if p_revision is null or p_revision < 0 or p_comment is null or length(p_comment) > 5000
     or jsonb_typeof(p_answers) is distinct from 'object' then
    raise sqlstate '22023' using message = 'Invalid ballot';
  end if;
  -- A tab showing the previous technical sheet must reload before it can save.
  if p_rubric = 'final_50_50' and is_technical and p_answers ? 'technical_review'
     and (p_answers - 'concept') = jsonb_build_object('technical_review', p_answers -> 'technical_review')
     and (p_answers ? 'concept') <> public.jury_final_criterion_applies(p_rubric, false, true) then
    raise sqlstate 'PT412' using message = 'RUBRIC_CHANGED';
  end if;
  if (select count(*) from jsonb_object_keys(p_answers)) <>
     (select count(*) from public.jury_final_criteria c where c.rubric = p_rubric and public.jury_final_criterion_applies(c.rubric, c.technical, is_technical))
     or exists (select 1 from public.jury_final_criteria c where c.rubric = p_rubric and public.jury_final_criterion_applies(c.rubric, c.technical, is_technical)
       and (not (p_answers ? c.key) or
         (p_answers -> c.key not in ('0','1','2','3','4','5') and not (c.site_only and p_answers -> c.key = 'null'::jsonb)))) then
    raise sqlstate '22023' using message = 'Fill in the applicable criteria with scores from 0 to 5';
  end if;
  select * into previous from public.jury_final_ballots
    where rubric = p_rubric and user_id = juror and work_id = p_work_id;
  if public.jury_final_visible_answers(p_rubric, previous.answers, is_technical) = p_answers
     and previous.comment = p_comment then
    saved := previous;
  else
    if coalesce(previous.revision, 0) <> p_revision then raise sqlstate 'PT409' using message = 'BALLOT_CHANGED'; end if;
    insert into public.jury_final_ballots (rubric, user_id, work_id, answers, comment, revision)
    -- Keep an earlier concept score in the raw ballot when it is no longer editable.
    values (p_rubric, juror, p_work_id, coalesce(previous.answers, '{}'::jsonb) || p_answers, p_comment, p_revision + 1)
    on conflict (rubric, user_id, work_id) do update set answers = excluded.answers, comment = excluded.comment,
      revision = excluded.revision, updated_at = now()
    returning * into saved;
  end if;
  return jsonb_build_object('rubric', saved.rubric, 'work_id', saved.work_id, 'answers', p_answers,
    'comment', saved.comment, 'revision', saved.revision);
end
$$;

create or replace function jury_admin.save_ballot_with_nominations(
  p_rubric text, p_work_id text, p_answers jsonb, p_comment text, p_revision integer, p_nomination_keys text[]
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  juror uuid := public.jury_member_id();
  previous public.jury_final_ballots%rowtype;
  chosen text[];
  saved jsonb;
  revision_after integer;
begin
  -- The score and recommendations share the existing per-juror lock and transaction.
  perform 1 from public.jury_final_voters where user_id = juror for update;
  if not found or p_rubric is distinct from 'final_50_50' then
    raise sqlstate '42501' using message = 'Nomination recommendations require a final ballot';
  end if;
  select array(select key from unnest(array['context','statement','scale','experiment']::text[])
    with ordinality as allowed(key, position) where key = any(p_nomination_keys) order by position) into chosen;
  if p_nomination_keys is null or cardinality(p_nomination_keys) <> cardinality(chosen) then
    raise sqlstate '22023' using message = 'Unknown or duplicate nomination';
  end if;
  select * into previous from public.jury_final_ballots
    where rubric = p_rubric and user_id = juror and work_id = p_work_id;

  saved := jury_admin.save_ballot_row(p_rubric, p_work_id, p_answers, p_comment, p_revision);
  if coalesce(previous.nomination_keys, '{}'::text[]) is distinct from chosen then
    if coalesce(previous.revision, 0) <> p_revision then
      raise sqlstate 'PT409' using message = 'BALLOT_CHANGED';
    end if;
    -- Advance the version once, including when only the recommendations change.
    revision_after := greatest((saved ->> 'revision')::integer, coalesce(previous.revision, 0) + 1);
    update public.jury_final_ballots
      set nomination_keys = chosen, revision = revision_after, updated_at = now()
      where rubric = p_rubric and user_id = juror and work_id = p_work_id;
    saved := saved || jsonb_build_object('revision', revision_after);
  end if;
  return saved || jsonb_build_object('nomination_keys', chosen);
end
$$;

create function jury_admin.save_ballot_with_audit(
  p_rubric text, p_work_id text, p_answers jsonb, p_comment text, p_revision integer,
  p_nomination_keys text[], p_with_nominations boolean, p_legacy boolean default false
) returns jsonb language plpgsql set search_path = '' as $$
declare
  member uuid := public.jury_member_id();
  received timestamptz := clock_timestamp();
  http_request boolean := current_setting('request.method', true) = 'POST';
  result jsonb;
  failure_code text;
  failure_message text;
  http_status integer := 200;
begin
  begin
    if p_with_nominations then
      result := jury_admin.save_ballot_with_nominations(p_rubric, p_work_id, p_answers, p_comment,
        p_revision, p_nomination_keys);
    else
      result := jury_admin.save_ballot_row(p_rubric, p_work_id, p_answers, p_comment, p_revision);
    end if;
  exception when others then
    -- The vote and any nomination changes have already rolled back to this savepoint.
    if http_request is not true then
      raise;
    end if;
    get stacked diagnostics failure_code = returned_sqlstate, failure_message = message_text;
    if p_legacy and failure_code = 'PT412' then
      failure_code := 'PT403';
      failure_message := 'VOTING_CLOSED';
    end if;
    http_status := case failure_code
      when '22023' then 400
      when '42501' then 403
      when 'PT403' then 403
      when 'PT404' then 404
      when 'PT409' then 409
      when 'PT412' then 412
      when 'PT422' then 422
      else 500
    end;
  end;

  if http_request and member is not null then
    begin
      insert into jury_admin.save_events
        (received_at, member_id, work_id, requested_revision, saved_revision, http_status, sqlstate)
      select received, v.user_id, w.id, p_revision, (result ->> 'revision')::integer, http_status, failure_code
      from public.jury_final_voters v left join public.jury_works w on w.id = p_work_id
      where v.user_id = member;
    exception when others then
      -- A logging failure must never turn a saved ballot into a failed ballot.
      raise log 'Jury save audit write failed (%)', sqlstate;
    end;
  end if;

  if failure_code is not null then
    -- Raising again would roll back the log row along with the HTTP request.
    perform set_config('response.status', http_status::text, true);
    return jsonb_build_object('code', failure_code,
      'message', case when http_status = 500 then 'Save unavailable' else failure_message end,
      'details', null, 'hint', null);
  end if;
  return result;
end
$$;

revoke all on function jury_admin.save_ballot_row(text, text, jsonb, text, integer),
  jury_admin.save_ballot_with_nominations(text, text, jsonb, text, integer, text[]),
  jury_admin.save_ballot_with_audit(text, text, jsonb, text, integer, text[], boolean, boolean)
  from public, anon, authenticated, service_role;

create or replace function public.jury_save_rubric_ballot(
  p_rubric text, p_work_id text, p_answers jsonb, p_comment text, p_revision integer
) returns jsonb language sql security definer set search_path = '' as $$
  select jury_admin.save_ballot_with_audit(p_rubric, p_work_id, p_answers, p_comment, p_revision, null, false);
$$;

create or replace function public.jury_save_rubric_ballot(
  p_rubric text, p_work_id text, p_answers jsonb, p_comment text, p_revision integer, p_nomination_keys text[]
) returns jsonb language sql security definer set search_path = '' as $$
  select jury_admin.save_ballot_with_audit(p_rubric, p_work_id, p_answers, p_comment, p_revision, p_nomination_keys, true);
$$;

create or replace function public.jury_save_final_ballot(p_work_id text, p_answers jsonb, p_comment text, p_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return jury_admin.save_ballot_with_audit('original', p_work_id, p_answers, p_comment, p_revision, null, false, true);
exception when sqlstate 'PT412' then
  raise sqlstate 'PT403' using message = 'VOTING_CLOSED';
end
$$;

notify pgrst, 'reload schema';
commit;
