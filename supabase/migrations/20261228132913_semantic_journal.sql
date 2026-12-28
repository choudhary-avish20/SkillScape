alter table public.interpretation_usage drop constraint supported_journal_model,
 add constraint supported_journal_model check(model in ('sarvam-105b','saaras:v4','gemini-3.5-flash-lite'));

create table public.journal_notes(
 id uuid primary key,
 owner_id uuid not null default auth.uid() references public.worlds on delete cascade,
 body text not null check(length(trim(body))>0 and length(body)<=12000),
 transcript text check(length(transcript)<=12000),
 scope_id uuid,
 observations jsonb check(jsonb_typeof(observations)='array' and jsonb_array_length(observations)<=128),
 undone boolean not null default false,
 rejections integer not null default 0,
 revision integer not null default 0,
 created_at timestamptz not null default now(),
 deleted_at timestamptz,
 foreign key(owner_id,scope_id) references public.skills(owner_id,id)
);
create index journal_by_owner on public.journal_notes(owner_id,created_at desc);
create index journal_scope on public.journal_notes(owner_id,scope_id);
alter table public.journal_notes enable row level security;
revoke all on public.journal_notes from public,anon,authenticated;
grant select,insert(id,body,transcript,scope_id),update(body,observations,rejections,undone,deleted_at) on public.journal_notes to authenticated;
create policy own_notes on public.journal_notes for all to authenticated
 using(owner_id=(select auth.uid()) and (deleted_at is null or deleted_at>now()-interval '30 days'))
 with check(owner_id=(select auth.uid()));

alter table public.entries add column note_id uuid references public.journal_notes on delete cascade,
 add unique(note_id,skill_id);

-- Only the trigger can create or remove linked contributions. Serialize via the parent row.
create function public.project_journal_note() returns trigger language plpgsql security definer set search_path='' as $$
declare
 a jsonb; sid uuid; tid uuid; plan jsonb; mapped integer;
 applied uuid[]:='{}'; existing public.entries%rowtype;
begin
 if new.owner_id is distinct from auth.uid() then raise exception 'Wrong owner'; end if;
 new.revision:=old.revision+1;
 if new.body is distinct from old.body then new.observations:=null; end if;
 if new.deleted_at is not null then new.deleted_at:=coalesce(old.deleted_at,now()); end if;
 if not new.undone and new.deleted_at is null then
 for a in select value from jsonb_array_elements(new.observations) loop
   if coalesce(a->>'status','') not in ('practised','attempted') or a->>'skillId' is null then continue; end if;
   if coalesce(trim(a->>'evidence'),'')='' or strpos(new.body,a->>'evidence')=0 then raise exception 'Invalid evidence'; end if;
   sid:=(a->>'skillId')::uuid;
   tid:=(a->>'topicId')::uuid;
   select roadmap into strict plan from public.skills where owner_id=new.owner_id and id=sid for update;
   if plan is not null and tid is null then continue; end if;
   mapped:=null;
   if tid is not null then
     select (t->>'room')::int into strict mapped from jsonb_array_elements(plan) t where t->>'id'=tid::text;
   end if;
   if sid=any(applied) then continue; end if;
   applied:=array_append(applied,sid);
   select * into existing from public.entries where note_id=new.id and skill_id=sid and owner_id=new.owner_id;
   if found then
     if existing.topic_id is not distinct from tid and existing.body=new.body and existing.evidence is not distinct from left(a->>'evidence',1200) then continue; end if;
     delete from public.entries where id=existing.id;
   end if;
   insert into public.entries(id,note_id,owner_id,skill_id,topic_id,room,body,transcript,created_at,evidence,progress,blocker,intention)
   values(gen_random_uuid(),new.id,new.owner_id,sid,tid,mapped,new.body,new.transcript,new.created_at,left(a->>'evidence',1200),left(a->>'progress',1200),left(a->>'blocker',1200),left(a->>'intention',1200));
 end loop;
 end if;
 delete from public.entries where note_id=new.id and owner_id=new.owner_id and not(skill_id=any(applied));
 return new;
end $$;
revoke execute on function public.project_journal_note() from public,anon,authenticated;
create trigger sync_note before update on public.journal_notes for each row execute function public.project_journal_note();
