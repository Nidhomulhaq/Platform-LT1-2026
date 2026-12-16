create or replace function public.validate_competition_score()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  competition_criteria jsonb;
  criterion jsonb;
  criterion_id text;
  criterion_score numeric;
  criterion_weight numeric;
  criterion_score_count bigint;
  total_score numeric := 0;
begin
  select competition.criteria
    into competition_criteria
  from public.competitions as competition
  where competition.id = new.competition_id;

  if competition_criteria is null then
    raise exception 'Competition not found' using errcode = '23503';
  end if;

  if jsonb_array_length(competition_criteria) = 0 then
    if new.criterion_scores <> '{}'::jsonb or new.score_value > 100 then
      raise exception 'This competition accepts a single score from 0 to 100'
        using errcode = '23514';
    end if;
    return new;
  end if;

  select count(*)
    into criterion_score_count
  from jsonb_object_keys(new.criterion_scores);

  if criterion_score_count <> jsonb_array_length(competition_criteria) then
    raise exception 'Every competition criterion must have exactly one score'
      using errcode = '23514';
  end if;

  for criterion in
    select item.value
    from jsonb_array_elements(competition_criteria) as item
  loop
    criterion_id := criterion ->> 'id';
    if criterion_id is null
      or length(trim(criterion_id)) = 0
      or jsonb_typeof(new.criterion_scores -> criterion_id)
        is distinct from 'number'
    then
      raise exception 'Competition criterion scores are invalid'
        using errcode = '23514';
    end if;

    criterion_score := (new.criterion_scores ->> criterion_id)::numeric;
    criterion_weight := (criterion ->> 'weight')::numeric;
    if criterion_score < 0 or criterion_score > criterion_weight then
      raise exception 'Each criterion score must be within its assigned weight'
        using errcode = '23514';
    end if;

    total_score := total_score + criterion_score;
  end loop;

  if new.score_value <> total_score then
    raise exception 'Total score must equal the sum of criterion scores'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_competition_score() from public;