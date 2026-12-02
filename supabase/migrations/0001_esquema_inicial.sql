-- SmartSub: esquema inicial (implementa o modelo ER da Entrega 1)
-- Entidades: Usuário (perfis), Assinatura, Categoria, Serviço, Notificação
-- + tabelas de apoio: inscrições de push e reportes de link (US07).
-- Segurança: Row Level Security em todas as tabelas. Cada usuário só enxerga os próprios dados.

create extension if not exists "pgcrypto";

-- ---------- Categoria ----------
create table public.categorias (
  id   text primary key,
  nome text not null,
  cor  text not null default '#C3CBC9'
);

-- ---------- Serviço (fornecedor + informações de cancelamento, UC14) ----------
create table public.servicos (
  id                    text primary key,
  nome                  text not null,
  categoria_id          text not null references public.categorias(id),
  preco_referencia      integer check (preco_referencia is null or preco_referencia > 0), -- centavos
  plano                 text,
  url_cancelamento      text check (url_cancelamento is null or url_cancelamento like 'https://%'),
  passos_cancelamento   text[] not null default '{}',
  aliases_fatura        text[] not null default '{}',
  sigla                 text not null default '?',
  cor_fundo             text not null default '#E3F0ED',
  cor_texto             text not null default '#1F5F56',
  link_com_problema     boolean not null default false,
  atualizado_em         date
);

-- ---------- Usuário (perfil; credenciais ficam em auth.users) ----------
-- Sem CPF, telefone ou cartão: minimização de dados (LGPD).
create table public.perfis (
  id                        uuid primary key references auth.users(id) on delete cascade,
  nome                      text not null default '',
  antecedencia_alerta_dias  smallint not null default 2 check (antecedencia_alerta_dias in (1,2,3,7)),
  texto_ampliado            boolean not null default false,
  alto_contraste            boolean not null default false,
  onboarding_concluido      boolean not null default false,
  consentimento_em          timestamptz,
  eh_admin                  boolean not null default false,
  criado_em                 timestamptz not null default now()
);

-- ---------- Assinatura (entidade central) ----------
create table public.assinaturas (
  id                        uuid primary key default gen_random_uuid(),
  usuario_id                uuid not null references public.perfis(id) on delete cascade,
  servico_id                text references public.servicos(id) on delete set null,
  nome                      text not null check (char_length(nome) between 2 and 80),
  categoria_id              text not null references public.categorias(id),
  valor                     integer not null check (valor > 0 and valor <= 10000000), -- centavos
  periodicidade             text not null check (periodicidade in ('mensal','anual')),
  data_inicio               date not null,          -- a próxima cobrança é derivada (data_inicio + periodicidade)
  antecedencia_alerta_dias  smallint not null default 2 check (antecedencia_alerta_dias in (1,2,3,7)),
  situacao                  text not null default 'ativa' check (situacao in ('ativa','cancelada','encerrada')),
  encerrada_em              date,
  criada_em                 timestamptz not null default now()
);
create index assinaturas_usuario_idx on public.assinaturas(usuario_id);
create index assinaturas_ativas_idx on public.assinaturas(situacao) where situacao = 'ativa';

-- ---------- Notificação (aviso de renovação) ----------
create table public.notificacoes (
  id              uuid primary key default gen_random_uuid(),
  assinatura_id   uuid not null references public.assinaturas(id) on delete cascade,
  mensagem        text not null,
  data_cobranca   date not null,
  enviada_em      timestamptz,
  status          text not null check (status in ('pendente','enviada','sem_dispositivo','falhou')),
  criada_em       timestamptz not null default now(),
  unique (assinatura_id, data_cobranca)   -- no máximo um aviso por cobrança (idempotência)
);

-- ---------- Apoio: inscrições de push e reportes de link ----------
create table public.inscricoes_push (
  endpoint    text primary key,
  usuario_id  uuid not null references public.perfis(id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  criada_em   timestamptz not null default now()
);
create index inscricoes_push_usuario_idx on public.inscricoes_push(usuario_id);

create table public.reportes_link (
  id          uuid primary key default gen_random_uuid(),
  servico_id  text not null references public.servicos(id) on delete cascade,
  usuario_id  uuid references public.perfis(id) on delete set null,
  descricao   text not null check (char_length(descricao) <= 500),
  resolvido   boolean not null default false,
  criado_em   timestamptz not null default now()
);

-- ---------- Funções auxiliares ----------
create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select eh_admin from public.perfis where id = auth.uid()), false);
$$;

-- Cria o perfil quando a conta é criada (UC01), registrando o consentimento informado no cadastro.
create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, consentimento_em)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', ''),
    nullif(new.raw_user_meta_data->>'consentimento_em', '')::timestamptz
  );
  return new;
end;
$$;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- Impede que o próprio usuário se promova a administrador.
create or replace function public.proteger_admin() returns trigger
language plpgsql as $$
begin
  if new.eh_admin is distinct from old.eh_admin and not public.eh_admin() and auth.role() <> 'service_role' then
    raise exception 'Somente administradores alteram este campo';
  end if;
  return new;
end;
$$;
create trigger perfis_proteger_admin before update on public.perfis
  for each row execute function public.proteger_admin();

-- ---------- Row Level Security ----------
alter table public.categorias      enable row level security;
alter table public.servicos        enable row level security;
alter table public.perfis          enable row level security;
alter table public.assinaturas     enable row level security;
alter table public.notificacoes    enable row level security;
alter table public.inscricoes_push enable row level security;
alter table public.reportes_link   enable row level security;

-- Catálogo: leitura para usuários logados, escrita só para administradores (UC14).
create policy "catalogo leitura" on public.categorias for select to authenticated using (true);
create policy "servicos leitura" on public.servicos for select to authenticated using (true);
create policy "servicos admin" on public.servicos for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- Perfil: cada um vê e altera o próprio.
create policy "perfil proprio leitura" on public.perfis for select to authenticated using (id = auth.uid());
create policy "perfil proprio alteracao" on public.perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Assinaturas: CRUD apenas das próprias.
create policy "assinaturas proprias" on public.assinaturas for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Notificações: leitura das próprias (a escrita é feita pela rotina do sistema com service_role).
create policy "notificacoes proprias" on public.notificacoes for select to authenticated
  using (exists (select 1 from public.assinaturas a where a.id = assinatura_id and a.usuario_id = auth.uid()));

-- Push: cada um gerencia os próprios dispositivos.
create policy "push proprio" on public.inscricoes_push for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Reportes: qualquer usuário logado reporta; só admin lê e resolve.
create policy "reporte criar" on public.reportes_link for insert to authenticated with check (usuario_id = auth.uid());
create policy "reporte admin" on public.reportes_link for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
