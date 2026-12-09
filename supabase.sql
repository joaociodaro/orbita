-- Central JC: tabela única de documentos cifrados. O servidor só vê texto cifrado.
create table if not exists public.docs(
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pid text not null check (length(pid)=64),
  iv text not null,
  ct text not null check (length(ct) < 2000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, pid));
alter table public.docs enable row level security;
create policy "ler os proprios" on public.docs for select to authenticated using (user_id = (select auth.uid()));
create policy "criar os proprios" on public.docs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "alterar os proprios" on public.docs for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "apagar os proprios" on public.docs for delete to authenticated using (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.docs;
