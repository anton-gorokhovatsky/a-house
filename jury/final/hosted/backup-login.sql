-- Apply after voting-nomination-limit.sql. The default keeps every Auth identity unchanged.
begin;

create function public.jury_member_id() returns uuid
language sql stable set search_path = '' as $$
  select auth.uid();
$$;

revoke all on function public.jury_member_id() from public, anon, authenticated;
grant execute on function public.jury_member_id() to authenticated;

alter policy jury_member_reads_own_admission on public.jury_members
  using (user_id = (select public.jury_member_id()));

alter policy jury_members_read_works on public.jury_works
  using ((select exists (
    select 1 from public.jury_members as admission
    where admission.user_id = (select public.jury_member_id())
  )));

alter policy jury_members_read_final_pdfs on storage.objects
  using (
    bucket_id = 'jury-final'
    and (select exists (
      select 1 from public.jury_members as admission
      where admission.user_id = (select public.jury_member_id())
    ))
  );

create or replace function public.jury_final_rubric_sheet(p_rubric text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member_id', m.user_id, 'rubric', r.id, 'criteria_url', r.criteria_url, 'regulations_url', ctl.regulations_url,
    'role', case when v.user_id is null then 'observer' when v.technical then 'technical' else 'juror' end,
    'nomination_recommendations', r.id = 'final_50_50' and v.user_id is not null,
    'accepting', ctl.accepting and r.id = ctl.active_rubric,
    'criteria', coalesce((select jsonb_agg(to_jsonb(c) order by c.position)
      from public.jury_final_criteria c where c.rubric = r.id
      and v.user_id is not null and public.jury_final_criterion_applies(c.rubric, c.technical, v.technical)), '[]'::jsonb),
    'ballots', coalesce((select jsonb_agg(jsonb_build_object('work_id', b.work_id, 'answers', visible.answers,
      'comment', b.comment, 'revision', b.revision,
      'nomination_keys', case when r.id = 'final_50_50' then b.nomination_keys else '{}'::text[] end))
      from public.jury_final_ballots b
      cross join lateral (select public.jury_final_visible_answers(b.rubric, b.answers, v.technical) as answers) visible
      where b.user_id = m.user_id and b.rubric = r.id and visible.answers <> '{}'::jsonb), '[]'::jsonb)
  ) from public.jury_members m
  cross join public.jury_final_control ctl
  join public.jury_final_rubrics r on r.id = coalesce(p_rubric, ctl.active_rubric)
  left join public.jury_final_voters v on v.user_id = m.user_id
  where m.user_id = (select public.jury_member_id());
$$;

create or replace function public.jury_save_rubric_ballot(p_rubric text, p_work_id text, p_answers jsonb, p_comment text, p_revision integer)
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

create or replace function public.jury_save_rubric_ballot(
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

  saved := public.jury_save_rubric_ballot(p_rubric, p_work_id, p_answers, p_comment, p_revision);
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

notify pgrst, 'reload schema';
commit;
