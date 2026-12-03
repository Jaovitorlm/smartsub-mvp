# SmartSub: arquitetura, modelo de classes e rastreabilidade

Este documento serve de base para a **Questão 1** da Entrega 02 (modelo de classes e rastreabilidade) e descreve como o MVP foi construído.

## 1. Arquitetura em camadas

O MVP usa uma arquitetura em camadas (estilo Clean Architecture / Ports & Adapters) dentro de uma aplicação Next.js. A dependência aponta sempre **para dentro**: o domínio não conhece banco, framework nem interface.

```mermaid
flowchart TB
  subgraph Apresentação["Apresentação (View + Controller) — src/app, src/components"]
    V[Páginas React / PWA]
    C[Server Actions — acoes.ts<br/>rota /api/cron/alertas]
  end
  subgraph Aplicação["Aplicação (casos de uso) — src/application"]
    S[AssinaturaService · PainelService · AlertaService<br/>CancelamentoService · ContaService<br/>FeedbackService]
    P[[Portas: interfaces de repositório,<br/>Notificador, Relógio, GeradorDeId]]
  end
  subgraph Domínio["Domínio (regras de negócio) — src/domain"]
    D[Assinatura · LeitorDeFatura · CalculadoraDePainel<br/>RegrasDeConta · ValidadorDeServico<br/>criarFeedback]
  end
  subgraph Infra["Infraestrutura (adaptadores) — src/infrastructure"]
    R[Repositórios Supabase/Postgres]
    M[Repositórios em memória — testes]
    W[WebPushNotificador]
    O[OCR no navegador — pdf.js + Tesseract]
    F[Foto da tela — html-to-image, no navegador]
  end
  V --> C --> S --> D
  S --> P
  R -. implementa .-> P
  M -. implementa .-> P
  W -. implementa .-> P
  V --> O
  V --> F
```

| Camada | Pasta | Responsabilidade | Princípio aplicado |
|---|---|---|---|
| Domínio | `src/domain` | Entidades e regras puras (datas de cobrança, custo, leitura da fatura, validações) | Alta coesão; sem dependências externas; 100% testável em unidade |
| Aplicação | `src/application` | Casos de uso; orquestra domínio e portas | Inversão de dependência (DIP): depende de interfaces, não do Supabase |
| Infraestrutura | `src/infrastructure` | Adaptadores concretos: Postgres (Supabase), Web Push, OCR | Substituível: os testes usam as versões em memória |
| Apresentação | `src/app` | Telas (View) e Server Actions (Controller), estilo MVC | Validação de entrada com zod; nenhuma regra de negócio na tela |
| Composição | `src/infrastructure/container.ts` | Monta os serviços com os adaptadores certos (composition root) | Injeção de dependência por construtor |

**Segurança e privacidade (LGPD), por desenho:**
- A fatura é lida **no aparelho** (pdf.js/Tesseract no navegador). Só o texto das linhas vai para o servidor; o arquivo nunca é enviado nem guardado.
- Não pedimos senha de banco, cartão nem CPF (requisito não funcional da Entrega 1).
- Row Level Security no Postgres garante que cada usuário só leia e altere os próprios dados, mesmo que haja erro na aplicação.
- O consentimento é obrigatório no cadastro. A exclusão da conta apaga todos os dados em cascata (UC13).
- Papel de administrador protegido por trigger no banco: o usuário não consegue se promover.
- A foto do feedback é tirada e reduzida **no aparelho**, e só vai se a pessoa deixar marcado "Anexar a foto". No banco, só o autor grava e só administradores leem (RLS); ela é apagada junto com a conta.

## 2. Modelo de classes (gerado a partir do código)

```mermaid
classDiagram
  direction LR
  class Usuario {
    +id: string
    +nome: string
    +email: string
    +antecedenciaAlertaDias: number
    +textoAmpliado: boolean
    +altoContraste: boolean
    +onboardingConcluido: boolean
    +consentimentoEm: string
    +ehAdmin: boolean
  }
  class Assinatura {
    -dados: DadosAssinatura
    +id / usuarioId / servicoId?
    +nome: string
    +valorCentavos: number
    +periodicidade: mensal|anual
    +dataInicio: string
    +categoriaId: string
    +antecedenciaAlertaDias: number
    +situacao: ativa|cancelada|encerrada
    +criar(id, dados)$ Assinatura
    +proximaCobranca(hoje) string
    +diasAteCobranca(hoje) number
    +custoMensal() number
    +custoAnual() number
    +deveAlertar(hoje) boolean
    +mensagemDeAlerta(hoje, valor) string
    +editar(alteracoes)
    +encerrarAcompanhamento(hoje)
    +marcarComoCancelada(hoje)
  }
  class Categoria {
    +id: string
    +nome: string
    +cor: string
  }
  class Servico {
    +id: string
    +nome: string
    +precoReferenciaCentavos?: number
    +urlCancelamento?: string
    +passosCancelamento: string[]
    +aliasesFatura: string[]
    +logo?: string
    +linkComProblema: boolean
    +atualizadoEm: string
  }
  class Notificacao {
    +id: string
    +assinaturaId: string
    +dataCobranca: string
    +mensagem: string
    +status: pendente|enviada|sem_dispositivo|falhou
  }
  class ReporteDeLink {
    +servicoId: string
    +descricao: string
    +resolvido: boolean
  }
  class Feedback {
    +id: string
    +usuarioId: string
    +tipo: problema|sugestao
    +texto: string
    +rota: string
    +imagem?: string
    +contexto: aparelho, tela, versão
    +resolvido: boolean
    +criarFeedback(usuarioId, entrada)$ NovoFeedback
  }
  class InscricaoPush {
    +endpoint: string
    +p256dh: string
    +auth: string
  }
  class LeitorDeFatura {
    +extrairLancamentos(texto) Lancamento[]
    +ler(texto) ResultadoLeitura
  }
  class CalculadoraDePainel {
    +resumir(lista) ResumoPainel
    +ordenar(lista, criterio) Assinatura[]
    +alertasPendentes(lista) Assinatura[]
    +cobrancasNoMes(lista, ano, mes)
  }
  class RegrasDeConta {
    +validarSenha(s)$
    +validarEmail(e)$
    +exigirConsentimento(c)$
  }
  class ValidadorDeServico {
    +validar(s)$
  }

  class AssinaturaService {
    +cadastrar(usuarioId, entrada, confirmarDuplicada)
    +lerFatura(usuarioId, texto)
    +importarConferidas(usuarioId, itens)
    +editar(usuarioId, id, alteracoes)
    +encerrarAcompanhamento(usuarioId, id)
    +confirmarCancelamento(usuarioId, id)
  }
  class PainelService {
    +montar(usuarioId, ordem) VisaoPainel
  }
  class AlertaService {
    +verificarRenovacoes() RelatorioDeAlertas
  }
  class CancelamentoService {
    +instrucoesPara(usuarioId, assinaturaId)
    +reportarProblema(usuarioId, servicoId, descricao)
    +salvarServico(adminId, servico)
    +verificarLinks(fetcher)
  }
  class ContaService {
    +perfil(usuarioId)
    +atualizarPreferencias(usuarioId, p)
    +alterarAntecedenciaPadrao(usuarioId, dias)
    +excluirConta(usuarioId)
  }
  class FeedbackService {
    +enviar(usuarioId, entrada)
    +listarAbertos(adminId)
    +detalhar(adminId, id)
    +resolver(adminId, id)
  }
  class RepositorioDeFeedbacks {
    <<interface>>
    +registrar(f)
    +listarAbertos()
    +buscar(id)
    +resolver(id)
  }
  class RepositorioDeAssinaturas {
    <<interface>>
  }
  class RepositorioDeCatalogo {
    <<interface>>
  }
  class Notificador {
    <<interface>>
    +enviar(inscricao, mensagem)
  }

  Usuario "1" --> "0..*" Assinatura : possui
  Usuario "1" --> "0..*" InscricaoPush : aparelhos
  Assinatura "0..*" --> "1" Categoria : classificada em
  Assinatura "0..*" --> "0..1" Servico : refere-se a
  Servico "0..*" --> "1" Categoria
  Assinatura "1" --> "0..*" Notificacao : gera
  Servico "1" --> "0..*" ReporteDeLink : recebe
  Usuario "1" --> "0..*" Feedback : envia
  LeitorDeFatura ..> Servico : usa aliases
  CalculadoraDePainel ..> Assinatura
  AssinaturaService ..> LeitorDeFatura
  AssinaturaService ..> RepositorioDeAssinaturas
  PainelService ..> CalculadoraDePainel
  AlertaService ..> Notificador
  AlertaService ..> RepositorioDeAssinaturas
  CancelamentoService ..> RepositorioDeCatalogo
  CancelamentoService ..> ValidadorDeServico
  ContaService ..> RegrasDeConta
  FeedbackService ..> Feedback
  FeedbackService ..> RepositorioDeFeedbacks
```

O modelo segue o diagrama ER da Entrega 1 (Usuário, Assinatura, Categoria, Serviço, Notificação). Foram acrescentadas `ReporteDeLink` (US07), `InscricaoPush` (envio dos avisos ao celular) e `Feedback` (bugs e sugestões dos usuários durante a validação do MVP).

## 3. Rastreabilidade: requisito → código → teste

| Requisito (Entrega 1) | Classes / métodos | Tela | Testes |
|---|---|---|---|
| **US01 / UC01**: criar conta com modo acessível | `RegrasDeConta.validarSenha/validarEmail/exigirConsentimento`, `ContaService.concluirOnboarding` | `/criar-conta`, `/boas-vindas` | `Painel-Regras.test.ts`, `servicos.test.ts`, E2E "UC01" |
| **UC02**: entrar | Supabase Auth + `proxy.ts` | `/entrar` | E2E "rotas protegidas" |
| **US02 / UC03**: cadastro guiado | `Assinatura.criar/validar`, `AssinaturaService.cadastrar` (detecta duplicada) | `/adicionar/manual` | `Assinatura.test.ts`, `servicos.test.ts`, E2E |
| **US03 / UC04-UC05**: ler fatura e conferir | `LeitorDeFatura.ler`, `interpretarValor` (corrige OCR), `AssinaturaService.lerFatura/importarConferidas` | `/adicionar/fatura` | `LeitorDeFatura.test.ts`, `leitura-pdf.test.ts`, E2E (inclui `fatura-pagina-lenta.spec.ts`: arquivo escolhido antes de a página carregar) |
| **US04 / UC08**: painel de gastos | `CalculadoraDePainel.resumir/ordenar`, `PainelService.montar`; filtro por categoria e ordenação no aparelho (`PainelInterativo`), com o gasto só da categoria escolhida | `/`, `/relatorios`, `/calendario` | `Painel-Regras.test.ts`, E2E |
| **UC06**: editar assinatura | `Assinatura.editar`, `AssinaturaService.editar` | `/assinaturas/[id]` | `servicos.test.ts` |
| **UC07**: encerrar acompanhamento | `Assinatura.encerrarAcompanhamento` | `/assinaturas/[id]` | `Assinatura.test.ts`, `servicos.test.ts` |
| **US05 / UC10**: aviso antes da renovação | `Assinatura.deveAlertar/mensagemDeAlerta`, `AlertaService.verificarRenovacoes` (idempotente), `WebPushNotificador`, `sw.js` | cartão de alerta no painel e push | `Assinatura.test.ts`, `servicos.test.ts` |
| **UC09**: configurar antecedência | `ContaService.alterarAntecedenciaPadrao` | `/perfil`, `/assinaturas/[id]` | `servicos.test.ts` |
| **US06 / UC11**: atalho de cancelamento | `CancelamentoService.instrucoesPara`, `Assinatura.marcarComoCancelada` | `/assinaturas/[id]#cancelar` | `servicos.test.ts`, E2E |
| **US07**: contingência de link | `CancelamentoService.reportarProblema/verificarLinks`, `modoContingencia` | `/assinaturas/[id]`, `/admin` | `servicos.test.ts` |
| **UC12**: acessibilidade | `ContaService.atualizarPreferencias` (`.ampliado`, `.contraste`) | `/perfil` | `servicos.test.ts` |
| **UC13**: excluir conta (LGPD) | `ContaService.excluirConta` (cascata no banco) | `/perfil` | `servicos.test.ts`, E2E |
| **UC14**: manter informações de cancelamento (Admin) | `CancelamentoService.salvarServico/resolverReporte`, `ValidadorDeServico` | `/admin` | `servicos.test.ts` |
| **Evolução (validação com fatura real)**: várias faturas de uma vez, recorrência entre meses, loja de apps, "Pode ser assinatura?" | `LeitorDeFatura.lerVarias`, `chaveDoComerciante`, `AssinaturaService.lerFaturas`, `limites.ts` (ponto único para limitar por plano no futuro) | `/adicionar/fatura` | `LeitorDeFatura.test.ts`, E2E |
| **Evolução**: serviços incluídos (Meli+ inclui Disney+) e período grátis | `Assinatura.incluidos/emPeriodoGratuito/custoMensalEm`, `INCLUIDOS_SUGERIDOS` | `/adicionar/manual`, `/assinaturas/[id]` | `Assinatura-incluidos.test.ts`, E2E |
| **Evolução**: extra ligado à principal (Canais Globo → Amazon Prime): cancelar a principal leva os extras junto | `Assinatura.extraDe/vincularComoExtraDe`, `AssinaturaService.listarExtras/confirmarCancelamento`, `EXTRA_DE_SUGERIDO`, `agruparExtras` | `/adicionar/manual`, `/assinaturas/[id]`, `/` | `servicos.test.ts`, E2E |
| **Evolução**: lembrete de cartões e lojas ("Onde mais procurar") | lista local (localStorage, sem dados no servidor) | `/adicionar/onde-procurar` | E2E |
| **Evolução (validação do MVP)**: botão flutuante de bug/sugestão com foto da tela marcada pelo usuário | `criarFeedback` (validação), `FeedbackService.enviar/listarAbertos/detalhar/resolver`, `RepositorioDeFeedbacks`, `BotaoFeedback` | todas as telas logadas; `/admin/feedbacks` | `feedback.test.ts`, E2E |
| **Evolução (usabilidade)**: troca de abas mais suave e por arrasto no celular | `abas.ts` (`abaVizinha`), `ArrastarEntreAbas`, `template.tsx` (animação), `loading.tsx` | Início ↔ Calendário ↔ Relatórios ↔ Perfil | `abas.test.ts`, E2E |

## 4. Estratégia de testes (pirâmide)

| Nível | Ferramenta | O que cobre | Onde |
|---|---|---|---|
| Unidade (caixa-branca) | Vitest | Regras do domínio: datas de cobrança (fim de mês, ano bissexto), custos, leitura da fatura, valores com erro de OCR | `tests/unit` |
| Integração | Vitest + repositórios em memória; pdf.js real | Casos de uso completos pelos serviços; leitura de um PDF de fatura de verdade | `tests/integration` |
| Sistema / aceitação (caixa-preta) | Playwright, navegador de celular | Fluxo do usuário de ponta a ponta contra o app publicado | `tests/e2e` |

A cobertura mínima é exigida no CI: linhas ≥ 85%, funções ≥ 85%, ramos ≥ 75%. O resultado atual está no relatório `npm run test:coverage`.

## 5. DevOps (CI/CD)

`.github/workflows/ci-cd.yml`: a cada push ou PR, roda lint → tipos → testes com cobertura → build. No `main`, com tudo verde, faz o deploy em produção na Vercel e roda os testes E2E contra a URL publicada. Uma rotina diária (Vercel Cron, `vercel.json`) envia os avisos de renovação e verifica os links de cancelamento.
