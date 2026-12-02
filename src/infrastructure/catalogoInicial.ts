import type { Categoria, Servico } from "@/domain/catalogo";

/**
 * Catálogo inicial (mesmo do protótipo do CIAEM). Os preços são de referência (nov/2026) e o usuário confere ao cadastrar.
 * Os links e passos de cancelamento são mantidos pelo administrador (UC14) e verificados diariamente (US07).
 * Este arquivo também gera o seed SQL (scripts/gerar-seed.mjs).
 */
export const CATEGORIAS: Categoria[] = [
  { id: "streaming", nome: "Streaming", cor: "#2B7F72" },
  { id: "musica", nome: "Música", cor: "#93C3B7" },
  { id: "estudo", nome: "Estudo", cor: "#A9A3E3" },
  { id: "armazenamento", nome: "Armazenamento", cor: "#8E9FA2" },
  { id: "produtividade", nome: "Produtividade", cor: "#5B5FC7" },
  { id: "jogos", nome: "Jogos", cor: "#F2A068" },
  { id: "saude", nome: "Saúde e bem-estar", cor: "#E3C25F" },
  { id: "outros", nome: "Outros", cor: "#C3CBC9" },
];

const LOJA = ["Abra a loja onde você assinou (Google Play ou App Store)", "Entre em Assinaturas", "Escolha o serviço e toque em Cancelar assinatura"];

type S = Omit<Servico, "linkComProblema" | "atualizadoEm">;
/** Serviços com ícone oficial em public/logos (origem de cada arquivo em public/logos/FONTES.md). */
const COM_LOGO = new Set(["netflix", "disney", "prime", "globoplay", "spotify", "youtube", "duolingo", "m365", "canva", "googleone", "gamepass", "smartfit", "chatgpt", "claude", "melimais", "canaisglobo", "icloud", "totalpass"]);
const s = (x: S): Servico => ({ ...x, logo: COM_LOGO.has(x.id) ? `/logos/${x.id}.png` : null, linkComProblema: false, atualizadoEm: "2026-11-20" });

export const SERVICOS: Servico[] = [
  s({ id: "netflix", nome: "Netflix", categoriaId: "streaming", precoReferenciaCentavos: 5190, plano: "Padrão", sigla: "N", corFundo: "#141414", corTexto: "#E50914",
    urlCancelamento: "https://www.netflix.com/cancelplan", passosCancelamento: ["Entre em netflix.com pelo navegador", "Abra Conta e depois Assinatura", "Toque em Cancelar assinatura e confirme"], aliasesFatura: ["NETFLIX", "NETFLIX.COM"] }),
  s({ id: "disney", nome: "Disney+", categoriaId: "streaming", precoReferenciaCentavos: 4990, plano: "Padrão", sigla: "D+", corFundo: "#0E1B4D", corTexto: "#FFFFFF",
    urlCancelamento: "https://www.disneyplus.com/account", passosCancelamento: ["Acesse sua conta no site do Disney+", "Toque na sua assinatura", "Escolha Cancelar assinatura"], aliasesFatura: ["DISNEY PLUS", "DISNEYPLUS", "DISNEY+"] }),
  s({ id: "prime", nome: "Amazon Prime", categoriaId: "streaming", precoReferenciaCentavos: 1990, plano: "Mensal", sigla: "P", corFundo: "#1E9BF0", corTexto: "#FFFFFF",
    urlCancelamento: "https://www.amazon.com.br/gp/primecentral", passosCancelamento: ["Abra Sua conta e depois Prime", "Toque em Gerenciar assinatura", "Selecione Encerrar assinatura"], aliasesFatura: ["AMAZON PRIME", "AMAZONPRIME", "PRIME VIDEO", "AMZN PRIME"] }),
  s({ id: "globoplay", nome: "Globoplay", categoriaId: "streaming", precoReferenciaCentavos: 3990, plano: "Premium", sigla: "G", corFundo: "#F0003C", corTexto: "#FFFFFF",
    urlCancelamento: "https://minhaconta.globo.com", passosCancelamento: ["Entre em Minha Conta Globo", "Abra Assinaturas", "Toque em Cancelar e confirme"], aliasesFatura: ["GLOBOPLAY", "GLOBO PLAY"] }),
  s({ id: "spotify", nome: "Spotify Premium", categoriaId: "musica", precoReferenciaCentavos: 2390, plano: "Individual", sigla: "S", corFundo: "#1DB954", corTexto: "#FFFFFF",
    urlCancelamento: "https://www.spotify.com/account/subscription/", passosCancelamento: ["Entre na sua conta pelo site do Spotify", "Abra Gerenciar seu plano", "Toque em Cancelar Premium"], aliasesFatura: ["SPOTIFY"] }),
  s({ id: "youtube", nome: "YouTube Premium", categoriaId: "musica", precoReferenciaCentavos: 2690, plano: "Individual", sigla: "YT", corFundo: "#FF0033", corTexto: "#FFFFFF",
    urlCancelamento: "https://www.youtube.com/paid_memberships", passosCancelamento: ["Abra Compras e assinaturas no YouTube", "Toque em YouTube Premium", "Escolha Desativar e confirme"], aliasesFatura: ["YOUTUBE PREMIUM", "YOUTUBEPREMIUM", "GOOGLE YOUTUBE"] }),
  s({ id: "duolingo", nome: "Duolingo Super", categoriaId: "estudo", precoReferenciaCentavos: 3490, plano: "Individual", sigla: "D", corFundo: "#58CC02", corTexto: "#FFFFFF",
    urlCancelamento: "https://play.google.com/store/account/subscriptions", passosCancelamento: LOJA, aliasesFatura: ["DUOLINGO"] }),
  s({ id: "m365", nome: "Microsoft 365", categoriaId: "produtividade", precoReferenciaCentavos: 5100, plano: "Personal", sigla: "M", corFundo: "#EEEDF8", corTexto: "#5B5FC7",
    urlCancelamento: "https://account.microsoft.com/services", passosCancelamento: ["Entre em account.microsoft.com/services", "Localize o Microsoft 365", "Toque em Gerenciar e depois Cancelar assinatura"], aliasesFatura: ["MICROSOFT 365", "MICROSOFT*365", "MSFT 365", "OFFICE 365"] }),
  s({ id: "canva", nome: "Canva Pro", categoriaId: "produtividade", precoReferenciaCentavos: 3500, plano: "Pro", sigla: "C", corFundo: "#7D2AE8", corTexto: "#FFFFFF",
    urlCancelamento: "https://www.canva.com/settings/billing-and-plans", passosCancelamento: ["Entre no Canva pelo navegador", "Abra Configurações e depois Planos e cobrança", "Toque em Cancelar assinatura"], aliasesFatura: ["CANVA"] }),
  s({ id: "googleone", nome: "Google One", categoriaId: "armazenamento", precoReferenciaCentavos: 999, plano: "Básico 100 GB", sigla: "1", corFundo: "#FFFFFF", corTexto: "#1A73E8",
    urlCancelamento: "https://one.google.com/settings", passosCancelamento: ["Abra one.google.com e entre em Configurações", "Toque em Cancelar assinatura", "Confirme o cancelamento"], aliasesFatura: ["GOOGLE ONE", "GOOGLE STORAGE", "GOOGLEONE"] }),
  s({ id: "icloud", nome: "iCloud+", categoriaId: "armazenamento", precoReferenciaCentavos: 590, plano: "50 GB", sigla: "i", corFundo: "#E8F1FD", corTexto: "#3478F6",
    urlCancelamento: "https://support.apple.com/pt-br/HT202039", passosCancelamento: ["No iPhone, abra Ajustes e toque no seu nome", "Entre em Assinaturas", "Escolha iCloud+ e toque em Cancelar assinatura"], aliasesFatura: ["ICLOUD", "~APPLE.COM/BILL", "~APPLE COM BILL"] }),
  s({ id: "gamepass", nome: "Xbox Game Pass", categoriaId: "jogos", precoReferenciaCentavos: 5990, plano: "Premium", sigla: "X", corFundo: "#107C10", corTexto: "#FFFFFF",
    urlCancelamento: "https://account.microsoft.com/services", passosCancelamento: ["Entre em account.microsoft.com/services", "Localize o Game Pass", "Toque em Gerenciar e depois Cancelar assinatura"], aliasesFatura: ["XBOX GAME PASS", "GAME PASS", "XBOX"] }),
  s({ id: "smartfit", nome: "Smart Fit", categoriaId: "saude", precoReferenciaCentavos: 15990, plano: "Black", sigla: "SF", corFundo: "#FFC20E", corTexto: "#1F1F1F",
    urlCancelamento: "https://www.smartfit.com.br", passosCancelamento: ["Entre no app ou site da academia", "Abra Meu plano", "Siga a opção de cancelamento indicada pela academia"], aliasesFatura: ["SMARTFIT", "SMART FIT"] }),
  s({ id: "chatgpt", nome: "ChatGPT Plus", categoriaId: "produtividade", precoReferenciaCentavos: 9990, plano: "Plus", sigla: "GPT", corFundo: "#0D0D0D", corTexto: "#FFFFFF",
    urlCancelamento: "https://help.openai.com/pt-BR/articles/7232927-how-do-i-cancel-my-chatgpt-plus-subscription",
    passosCancelamento: ["Entre em chatgpt.com pelo navegador", "Toque no seu nome e abra Configurações › Conta", "Em Assinatura, toque em Gerenciar e depois em Cancelar plano", "Se assinou pelo iPhone ou Android, cancele na loja de apps"],
    aliasesFatura: ["OPENAI", "CHATGPT", "OPENAI CHATGPT"] }),
  s({ id: "totalpass", nome: "TotalPass", categoriaId: "saude", precoReferenciaCentavos: null, plano: null, sigla: "TP", corFundo: "#111111", corTexto: "#FFFFFF",
    urlCancelamento: null,
    passosCancelamento: ["Abra o app TotalPass e entre na sua conta", "Vá em Perfil e depois Meu plano", "Toque em Cancelar plano e confirme", "Se o plano é pela empresa, peça o cancelamento ao RH"],
    aliasesFatura: ["TOTALPASS", "TOTAL PASS"] }),
  s({ id: "claude", nome: "Claude", categoriaId: "produtividade", precoReferenciaCentavos: 11000, plano: "Pro", sigla: "C", corFundo: "#D97757", corTexto: "#FFFFFF",
    urlCancelamento: "https://claude.ai/settings/billing",
    passosCancelamento: ["Entre em claude.ai pelo navegador", "Abra Configurações › Cobrança", "Toque em Cancelar plano", "Se assinou pelo Android ou iPhone, cancele na Google Play ou nas Assinaturas da Apple"],
    aliasesFatura: ["CLAUDE", "ANTHROPIC", "CLAUDE AI"] }),
  s({ id: "melimais", nome: "Meli+", categoriaId: "streaming", precoReferenciaCentavos: null, plano: null, sigla: "M+", corFundo: "#FFE600", corTexto: "#2D3277",
    urlCancelamento: "https://www.mercadolivre.com.br/assinaturas",
    passosCancelamento: ["Entre no Mercado Livre e abra Minha conta › Assinaturas", "Toque em Meli+ e depois em Gerenciar assinatura", "Escolha Cancelar assinatura"],
    aliasesFatura: ["MELI+", "MELI MAIS", "MELIMAIS", "MERCADOLIVRE MELI", "MELI PLUS"] }),
  s({ id: "canaisglobo", nome: "Canais Globo", categoriaId: "streaming", precoReferenciaCentavos: 2990, plano: "Prime Video Channels", sigla: "G", corFundo: "#E2231A", corTexto: "#FFFFFF",
    urlCancelamento: "https://www.amazon.com.br/yourmembershipsandsubscriptions",
    passosCancelamento: ["Entre na Amazon e abra Sua conta › Assinaturas e associações", "Localize Canais Globo", "Toque em Cancelar canal"],
    aliasesFatura: ["CANAIS GLOBO", "GLOBO CANAIS", "AMAZON CHANNELS", "PRIME VIDEO CHANNELS"] }),
];
