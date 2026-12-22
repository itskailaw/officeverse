-- OfficeVerse 0009: invite people into an office. Safe to run more than once.
-- The owner or a partner (admin) creates an invite for an email address; the link is single-use
-- and expires after 7 days. Only someone signed in with that email can accept it.

create table if not exists public.workspace_invites (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email        text not null check (email = lower(email) and position('@' in email) > 1),
  role         public.member_role not null default 'manager' check (role in ('admin', 'manager')),
  token        text not null unique default encode(gen_random_bytes(24), 'hex'),
  invited_by   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users(id) on delete set null
);
create index if not exists workspace_invites_ws on public.workspace_invites (workspace_id, created_at desc);
alter table public.workspace_invites enable row level security;

drop policy if exists wi_select on public.workspace_invites;
drop policy if exists wi_insert on public.workspace_invites;
drop policy if exists wi_delete on public.workspace_invites;
create policy wi_select on public.workspace_invites for select
  using (public.has_role(workspace_id, array['owner','admin']::public.member_role[]));
create policy wi_insert on public.workspace_invites for insert
  with check (public.has_role(workspace_id, array['owner','admin']::public.member_role[]) and invited_by = auth.uid() and accepted_at is null);
create policy wi_delete on public.workspace_invites for delete
  using (public.has_role(workspace_id, array['owner','admin']::public.member_role[]));

-- What the invite page shows before sign-in: the office's name and who it is for (email masked).
create or replace function public.invite_preview(p_token text)
returns table (office text, email_hint text, status text)
language sql stable security definer set search_path = public as $$
  select coalesce((select c.name from public.companies c where c.workspace_id = i.workspace_id and c.id = 'co-wgs'), w.name),
         left(i.email, 1) || '•••' || substr(i.email, position('@' in i.email)),
         case when i.accepted_at is not null then 'used' when i.expires_at < now() then 'expired' else 'ok' end
  from public.workspace_invites i join public.workspaces w on w.id = i.workspace_id
  where i.token = p_token;
$$;

-- Accept: the signed-in user's email must match the invite.
create or replace function public.accept_invite(p_token text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  inv public.workspace_invites;
  my_email text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into inv from public.workspace_invites where token = p_token for update;
  if not found then raise exception 'This invite link is not valid.'; end if;
  if inv.accepted_at is not null then
    if inv.accepted_by = auth.uid() then return inv.workspace_id; end if;
    raise exception 'This invite has already been used.';
  end if;
  if inv.expires_at < now() then raise exception 'This invite has expired. Ask for a new one.'; end if;
  select lower(email) into my_email from auth.users where id = auth.uid();
  if my_email is distinct from inv.email then
    raise exception 'This invite is for %. Sign in with that email to accept it.', left(inv.email, 1) || '•••' || substr(inv.email, position('@' in inv.email));
  end if;
  insert into public.workspace_members (workspace_id, user_id, role)
    values (inv.workspace_id, auth.uid(), inv.role)
    on conflict (workspace_id, user_id) do nothing;
  update public.workspace_invites set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  return inv.workspace_id;
end $$;

-- People in an office, with their sign-in email (members only).
create or replace function public.workspace_people(p_ws uuid)
returns table (user_id uuid, email text, role public.member_role, joined timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, m.role, m.created_at
  from public.workspace_members m join auth.users u on u.id = m.user_id
  where m.workspace_id = p_ws and public.is_member(p_ws)
  order by (m.role = 'owner') desc, m.created_at;
$$;

-- Remove someone (owner or partner only; the owner can't be removed, and partners can't remove each other).
create or replace function public.remove_person(p_ws uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare target public.member_role;
begin
  select role into target from public.workspace_members where workspace_id = p_ws and user_id = p_user;
  if target is null then return; end if;
  if target = 'owner' then raise exception 'The owner can''t be removed.'; end if;
  if not (public.has_role(p_ws, array['owner']::public.member_role[])
          or (public.has_role(p_ws, array['admin']::public.member_role[]) and target <> 'admin')
          or p_user = auth.uid()) then
    raise exception 'Only the owner can remove a partner.';
  end if;
  delete from public.workspace_members where workspace_id = p_ws and user_id = p_user;
end $$;

grant execute on function public.invite_preview(text) to anon, authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.workspace_people(uuid) to authenticated;
grant execute on function public.remove_person(uuid, uuid) to authenticated;
