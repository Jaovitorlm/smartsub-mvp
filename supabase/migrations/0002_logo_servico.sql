-- Ícone oficial do serviço (uso referencial da marca). Só caminhos locais do próprio app:
-- carregar imagens de outros domínios exporia o IP do usuário a terceiros.
alter table public.servicos
  add column if not exists logo text
  check (logo is null or logo ~ '^/logos/[a-z0-9-]+\.(png|webp|svg)$');
