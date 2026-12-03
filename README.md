# SmartSub: gestão de assinaturas (MVP)

[![CI/CD](https://github.com/Jaovitorlm/smartsub-mvp/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Jaovitorlm/smartsub-mvp/actions/workflows/ci-cd.yml)

PWA para organizar assinaturas digitais. O usuário vê quanto gasta por mês e por ano, importa assinaturas lendo a fatura do cartão (no próprio aparelho), recebe aviso no celular antes de cada renovação e é levado ao caminho oficial para cancelar.

Projeto de Engenharia de Software II e Gestão da Inovação (UFU). Grupo: Henrique Melo de Araújo, João Vitor Lima Magalhães e Murilo Rodrigues de Moura.

- **App:** https://smartsub-mu.vercel.app (abra no celular e use "Adicionar à tela inicial")
- **Vídeo de demonstração:** https://github.com/Jaovitorlm/smartsub-mvp/releases/tag/v1.0.0
- **Arquitetura, modelo de classes e rastreabilidade:** [docs/arquitetura.md](docs/arquitetura.md)

## Funcionalidades (histórias da Entrega 1)

| | |
|---|---|
| US01 | Conta simples (sem CPF, cartão ou senha de banco), consentimento LGPD e modo acessível na primeira vez |
| US02 | Cadastro guiado pelo catálogo, com logo, categoria e preço já preenchidos; avisa se a assinatura é duplicada |
| US03 | Leitura da fatura em PDF ou foto (OCR no aparelho), com conferência antes de salvar |
| US04 | Painel com total mensal e anual, gráfico por categoria, ordenação, filtro, calendário e relatórios |
| US05 | Aviso antes da renovação (1, 2, 3 ou 7 dias), no app e por notificação push |
| US06 | Atalho para o cancelamento oficial, com passo a passo e registro da economia |
| US07 | Contingência quando o link falha: reporte pelo usuário, verificação diária e passo a passo |
| UC14 | Área do administrador para manter links e passos de cancelamento |

## Tecnologias

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Supabase (Postgres + Auth + RLS) · Web Push (VAPID) · pdf.js + Tesseract.js · zod · Vitest · Playwright · GitHub Actions · Vercel

## Como rodar

```bash
npm install
cp .env.example .env.local      # preencha com as chaves do Supabase e as VAPID (npm run push:vapid)
# no Supabase (SQL Editor): rode supabase/migrations/0001_esquema_inicial.sql e depois supabase/seed.sql
npm run dev                     # http://localhost:3000
```

No **seu próprio** projeto Supabase, para ter um administrador: crie a conta pelo app e rode no SQL Editor `update perfis set eh_admin = true where id = '<uuid do usuário>';`. Isso só funciona com acesso de dono ao banco. Pelo app ninguém consegue se promover: um gatilho no banco bloqueia.

## Qualidade

```bash
npm run lint           # ESLint (inclui regras de acessibilidade jsx-a11y)
npm run typecheck      # TypeScript
npm test               # testes de unidade e integração
npm run test:coverage  # com relatório de cobertura
npm run test:e2e       # ponta a ponta (precisa do app rodando e do Supabase)
npm run video:demo     # grava o vídeo de demonstração em demo-video/
```

## Estrutura

```
src/
  domain/          regras de negócio puras (Assinatura, LeitorDeFatura, CalculadoraDePainel…)
  application/     casos de uso (serviços) e portas (interfaces)
  infrastructure/  Supabase, Web Push, OCR, repositórios em memória, container de DI
  app/             telas (View) e Server Actions (Controller)
  components/      componentes de interface
supabase/          migração SQL (tabelas, RLS, triggers) e seed do catálogo
tests/             unit, integration, e2e
```
