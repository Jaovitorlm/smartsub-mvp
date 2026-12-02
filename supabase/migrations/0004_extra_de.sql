-- Extra cobrado à parte que depende de outra assinatura do mesmo usuário (ex.: Canais Globo → Amazon Prime).
-- Se a principal for apagada, o extra fica sem ligação (não é apagado).
alter table public.assinaturas
  add column if not exists extra_de uuid references public.assinaturas(id) on delete set null
    check (extra_de is null or extra_de <> id);
create index if not exists assinaturas_extra_de_idx on public.assinaturas (extra_de) where extra_de is not null;
