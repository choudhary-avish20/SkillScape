-- Supplemental literal evidence for a single confirmed reflection.
alter table public.entries add column evidence_spans text[];
grant insert(evidence_spans) on public.entries to authenticated;

create function public.check_entry_spans() returns trigger
language plpgsql set search_path='' as $$
declare
  excerpt text;
  remaining text;
  pos integer;
begin
  if tg_op='UPDATE' then
    if (new.body,new.skill_id,new.topic_id) is distinct from
       (old.body,old.skill_id,old.topic_id) then
      new.evidence_spans := null;
    end if;
    return new;
  end if;
  if new.evidence_spans is null then return new; end if;
  if array_ndims(new.evidence_spans) <> 1 or cardinality(new.evidence_spans) not between 1 and 96 then
    raise exception 'Invalid excerpt count';
  end if;
  remaining := new.body;
  foreach excerpt in array new.evidence_spans loop
    pos := strpos(remaining,excerpt);
    if excerpt is null or trim(excerpt)='' or length(excerpt)>1200 or pos=0 then
      raise exception 'Excerpt missing from reviewed text';
    end if;
    remaining := substr(remaining,pos+length(excerpt));
  end loop;
  return new;
end $$;
revoke execute on function public.check_entry_spans() from public,anon,authenticated;
create trigger check_entry_spans before insert or update of body,skill_id,topic_id on public.entries
for each row execute function public.check_entry_spans();
