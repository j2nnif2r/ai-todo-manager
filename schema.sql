-- AI Todo Manager Supabase schema
-- Based on docs/PRD.md

create extension if not exists pgcrypto;

-- 1:1 profile table linked to auth.users
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Per-user todo table
create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  description text,
  created_date timestamptz not null default now(),
  due_date timestamptz,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  category text not null default '개인',
  completed boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_todos_user_id on public.todos (user_id);
create index if not exists idx_todos_due_date on public.todos (due_date);
create index if not exists idx_todos_priority on public.todos (priority);
create index if not exists idx_todos_category on public.todos (category);
create index if not exists idx_todos_completed on public.todos (completed);

-- RLS
alter table public.users enable row level security;
alter table public.todos enable row level security;

-- Re-runnable policy setup
drop policy if exists "users_select_own" on public.users;
drop policy if exists "users_insert_own" on public.users;
drop policy if exists "users_update_own" on public.users;
drop policy if exists "users_delete_own" on public.users;

drop policy if exists "todos_select_own" on public.todos;
drop policy if exists "todos_insert_own" on public.todos;
drop policy if exists "todos_update_own" on public.todos;
drop policy if exists "todos_delete_own" on public.todos;

-- users: owner-only read/write
create policy "users_select_own"
on public.users
for select
to authenticated
using (auth.uid() = id);

create policy "users_insert_own"
on public.users
for insert
to authenticated
with check (auth.uid() = id);

create policy "users_update_own"
on public.users
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "users_delete_own"
on public.users
for delete
to authenticated
using (auth.uid() = id);

-- todos: owner-only read/write
create policy "todos_select_own"
on public.todos
for select
to authenticated
using (auth.uid() = user_id);

create policy "todos_insert_own"
on public.todos
for insert
to authenticated
with check (auth.uid() = user_id);

create policy "todos_update_own"
on public.todos
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "todos_delete_own"
on public.todos
for delete
to authenticated
using (auth.uid() = user_id);
