-- Serviços incluídos num plano (ex.: Meli+ inclui Disney+) e período grátis (a primeira cobrança é em data_inicio).
-- Incluídos não têm cobrança própria: aparecem no painel sem somar valor.
alter table public.assinaturas
  add column if not exists incluidos text[] not null default '{}'
    check (cardinality(incluidos) <= 8),
  add column if not exists periodo_gratuito boolean not null default false;
