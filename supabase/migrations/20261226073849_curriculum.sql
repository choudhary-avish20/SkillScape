-- Roadmaps now hold ordered topics. Room indices remain zero-based.
do $$ begin
 if exists(select from public.skills where roadmap is not null) then
   raise exception 'Migrate legacy roadmap labels before enabling curricula';
 end if;
end $$;
alter table public.skills drop constraint skills_roadmap_check,
 add column started boolean not null default false;
alter table public.entries add column topic_id uuid;
grant update(roadmap,started) on public.skills to authenticated;
grant insert(topic_id), update(topic_id) on public.entries to authenticated;

create function public.validate_plan() returns trigger language plpgsql set search_path='' as $$
declare topic jsonb;
begin
 if tg_op='INSERT' then
   new.started := false;
 else
   if old.started and (not new.started or new.roadmap is distinct from old.roadmap) then
     raise exception 'Construction has started. Curriculum is locked.';
   end if;
   if (new.roadmap is null) <> (old.roadmap is null) then
     raise exception 'Learning mode cannot change';
   end if;
   if new.roadmap is not distinct from old.roadmap then return new; end if;
 end if;
 if new.roadmap is null then return new; end if;
 if jsonb_typeof(new.roadmap) <> 'array' or jsonb_array_length(new.roadmap)=0 then
   raise exception 'Add at least one topic';
 end if;
 for topic in select value from jsonb_array_elements(new.roadmap) loop
   if not coalesce(jsonb_typeof(topic->'title')='string' and length(trim(topic->>'title'))>0
      and jsonb_typeof(topic->'unit')='string' and length(trim(topic->>'unit'))>0
      and jsonb_typeof(topic->'room')='number' and (topic->>'room')::integer between 0 and 23
      and (topic->>'id')::uuid::text=topic->>'id',false)
   then raise exception 'Invalid topic or room'; end if;
 end loop;
 if (select count(distinct value->>'id') from jsonb_array_elements(new.roadmap)) <> jsonb_array_length(new.roadmap)
 then raise exception 'Duplicate topic identifier'; end if;
 return new;
end $$;
create trigger validate_plan before insert or update of roadmap, started on public.skills
 for each row execute function public.validate_plan();

create or replace function public.check_entry() returns trigger language plpgsql set search_path='' as $$
declare plan jsonb;
begin
 select roadmap into strict plan from public.skills
 where owner_id=new.owner_id and id=new.skill_id for update;
 if plan is null then
   if new.room is not null or new.topic_id is not null then raise exception 'Freeform entry cannot target a room'; end if;
 elsif not exists(select from jsonb_array_elements(plan) t
   where (t->>'id')::uuid=new.topic_id and (t->>'room')::integer=new.room)
 then raise exception 'Topic and room must match the saved curriculum'; end if;
 if tg_op='UPDATE' and new.deleted_at is not null then
   new.deleted_at := coalesce(old.deleted_at, now());
 end if;
 return new;
end $$;

-- AFTER runs only for successful writes, including ON CONFLICT DO NOTHING retries.
create function public.start_construction() returns trigger language plpgsql set search_path='' as $$
begin
 update public.skills set started=true where owner_id=new.owner_id and id=new.skill_id
   and roadmap is not null and not started;
 return new;
end $$;
create trigger start_construction after insert or update of skill_id on public.entries
 for each row execute function public.start_construction();
