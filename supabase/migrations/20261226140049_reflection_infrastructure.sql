-- Existing typed entries retain their original body and construction links.
alter table public.entries
  add column transcript text check (length(trim(transcript)) between 1 and 12000),
  add column progress text check (length(progress) <= 1200),
  add column blocker text check (length(blocker) <= 1200),
  add column intention text check (length(intention) <= 1200),
  add column evidence text check (length(evidence) between 1 and 1200 and
    (strpos(body,evidence)>0 or strpos(coalesce(transcript,''),evidence)>0));
grant insert(transcript,progress,blocker,intention,evidence),
      update(progress,blocker,intention,evidence) on public.entries to authenticated;

-- Rewording or reassigning a note invalidates the previous interpretation.
create function public.clear_entry_interpretation() returns trigger
language plpgsql set search_path='' as $$
begin
 if (new.body,new.skill_id,new.topic_id) is distinct from (old.body,old.skill_id,old.topic_id) then
   new.progress:=null;
   new.blocker:=null;
   new.intention:=null;
   new.evidence:=null;
 end if;
 return new;
end $$;
create trigger clear_entry_interpretation before update of body,skill_id,topic_id on public.entries
 for each row execute function public.clear_entry_interpretation();

-- One reservation per user and request. No prompts, output, audio or skill names.
create table public.interpretation_usage (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 request_id uuid not null,
 requested_at timestamptz not null default clock_timestamp(),
 model text not null default 'sarvam-105b',
 outcome text not null default 'pending' check(outcome in ('pending','ok','timeout','throttled','invalid','unavailable')),
 latency_ms integer check(latency_ms>=0),
 input_tokens integer check(input_tokens>=0),
 output_tokens integer check(output_tokens>=0),
 primary key(owner_id,request_id)
);
create index interpretation_by_time on public.interpretation_usage(owner_id,requested_at);
alter table public.interpretation_usage enable row level security;
revoke all on public.interpretation_usage from public,anon,authenticated;
grant select,insert(request_id),update(outcome,latency_ms,input_tokens,output_tokens)
 on public.interpretation_usage to authenticated;
create policy read_usage on public.interpretation_usage for select to authenticated
 using (owner_id=(select auth.uid()));
create policy reserve_usage on public.interpretation_usage for insert to authenticated
 with check (owner_id=(select auth.uid()));
create policy finish_usage on public.interpretation_usage for update to authenticated
 using (owner_id=(select auth.uid()) and outcome='pending')
 with check (owner_id=(select auth.uid()) and outcome<>'pending');

create function public.bound_interpretation_usage() returns trigger
language plpgsql set search_path='' as $$
declare recent bigint; daily bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text,0));
 select count(*) filter (where requested_at>now()-interval '1 minute'),count(*)
 into recent,daily from public.interpretation_usage
 where owner_id=new.owner_id and requested_at>now()-interval '24 hours';
 if recent>=6 or daily>=60 then
   raise exception 'Interpretation limit reached' using errcode='PT429';
 end if;
 return new;
end $$;
create trigger bound_interpretation_usage before insert on public.interpretation_usage
 for each row execute function public.bound_interpretation_usage();
