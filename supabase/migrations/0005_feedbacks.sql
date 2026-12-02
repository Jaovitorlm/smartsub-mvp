-- Feedback (bug/sugestão) pelo botão flutuante, com foto opcional da tela onde a pessoa estava.
-- A foto pode mostrar dados pessoais: só o próprio autor grava e só administradores leem (RLS).
-- Ao excluir a conta, os feedbacks e as fotos vão junto (on delete cascade), como pede a LGPD.
create table public.feedbacks (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references public.perfis(id) on delete cascade,
  tipo        text not null check (tipo in ('problema', 'sugestao')),
  texto       text not null check (char_length(texto) between 3 and 1000),
  rota        text not null check (char_length(rota) <= 200),
  imagem      text check (imagem is null or char_length(imagem) <= 900000),
  com_imagem  boolean generated always as (imagem is not null) stored,
  contexto    jsonb not null default '{}'::jsonb,
  resolvido   boolean not null default false,
  criado_em   timestamptz not null default now()
);

create index feedbacks_abertos on public.feedbacks (resolvido, criado_em desc);

alter table public.feedbacks enable row level security;

create policy "feedback criar" on public.feedbacks for insert to authenticated with check (usuario_id = auth.uid());
create policy "feedback admin" on public.feedbacks for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
