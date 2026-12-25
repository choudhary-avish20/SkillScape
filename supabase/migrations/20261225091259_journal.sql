create table public.worlds (
 owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
 seed uuid not null default gen_random_uuid(),
 generator_version integer not null default 1
);

create table public.skills (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references public.worlds on delete cascade,
 name text not null check (length(trim(name)) between 1 and 100),
 plot integer not null check (plot >= 0),
 design text not null default 'brick',
 palette text not null default 'clay',
 roadmap jsonb check (jsonb_typeof(roadmap) = 'array' and jsonb_array_length(roadmap) between 1 and 24),
 unique(owner_id, plot), unique(owner_id,id)
);

create table public.entries (
 id uuid primary key,
 owner_id uuid not null default auth.uid(),
 skill_id uuid not null,
 body text not null check (length(trim(body)) > 0),
 room integer check (room between 0 and 23),
 milestone boolean not null default false,
 created_at timestamptz not null default now(),
 deleted_at timestamptz,
 foreign key(owner_id,skill_id) references public.skills(owner_id,id) on delete cascade
);
create index entries_history on public.entries(owner_id,skill_id,created_at,id);

alter table public.worlds enable row level security;
alter table public.skills enable row level security;
alter table public.entries enable row level security;
create policy own_world on public.worlds for all to authenticated using (owner_id = (select auth.uid()));
create policy own_skills on public.skills for all to authenticated using (owner_id = (select auth.uid()));
create policy own_entries on public.entries for all to authenticated
 using (owner_id = (select auth.uid()) and (deleted_at is null or deleted_at > now() - interval '30 days'))
 with check (owner_id = (select auth.uid()));

revoke all on public.worlds, public.skills, public.entries from public, anon, authenticated;
grant select, insert on public.worlds, public.skills to authenticated;
grant update(name,design,palette) on public.skills to authenticated;
grant select, insert(id,skill_id,body,room,milestone), update(body,skill_id,room,milestone,deleted_at) on public.entries to authenticated;

create function public.check_entry() returns trigger language plpgsql set search_path = '' as $$
declare rooms integer;
begin
 select jsonb_array_length(roadmap) into strict rooms from public.skills
 where owner_id = new.owner_id and id = new.skill_id;
 if (rooms is null) <> (new.room is null) or new.room >= rooms then
   raise exception 'Entry does not match skill roadmap';
 end if;
 if tg_op = 'UPDATE' and new.deleted_at is not null then
   new.deleted_at := coalesce(old.deleted_at, now());
 end if;
 return new;
end $$;
create trigger validate_entry before insert or update on public.entries
 for each row execute function public.check_entry();
