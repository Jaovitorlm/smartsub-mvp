-- Gerado por scripts/gerar-seed.mjs. Não edite à mão.

insert into public.categorias (id, nome, cor) values
  ('streaming', 'Streaming', '#2B7F72'),
  ('musica', 'Música', '#93C3B7'),
  ('estudo', 'Estudo', '#A9A3E3'),
  ('armazenamento', 'Armazenamento', '#8E9FA2'),
  ('produtividade', 'Produtividade', '#5B5FC7'),
  ('jogos', 'Jogos', '#F2A068'),
  ('saude', 'Saúde e bem-estar', '#E3C25F'),
  ('outros', 'Outros', '#C3CBC9')
on conflict (id) do update set nome = excluded.nome, cor = excluded.cor;

insert into public.servicos (id, nome, categoria_id, preco_referencia, plano, url_cancelamento, passos_cancelamento, aliases_fatura, sigla, cor_fundo, cor_texto, logo, atualizado_em) values
  ('netflix', 'Netflix', 'streaming', 5190, 'Padrão', 'https://www.netflix.com/cancelplan', array['Entre em netflix.com pelo navegador', 'Abra Conta e depois Assinatura', 'Toque em Cancelar assinatura e confirme']::text[], array['NETFLIX', 'NETFLIX.COM']::text[], 'N', '#141414', '#E50914', '/logos/netflix.png', '2026-11-20'),
  ('disney', 'Disney+', 'streaming', 4990, 'Padrão', 'https://www.disneyplus.com/account', array['Acesse sua conta no site do Disney+', 'Toque na sua assinatura', 'Escolha Cancelar assinatura']::text[], array['DISNEY PLUS', 'DISNEYPLUS', 'DISNEY+']::text[], 'D+', '#0E1B4D', '#FFFFFF', '/logos/disney.png', '2026-11-20'),
  ('prime', 'Amazon Prime', 'streaming', 1990, 'Mensal', 'https://www.amazon.com.br/gp/primecentral', array['Abra Sua conta e depois Prime', 'Toque em Gerenciar assinatura', 'Selecione Encerrar assinatura']::text[], array['AMAZON PRIME', 'AMAZONPRIME', 'PRIME VIDEO', 'AMZN PRIME']::text[], 'P', '#1E9BF0', '#FFFFFF', '/logos/prime.png', '2026-11-20'),
  ('globoplay', 'Globoplay', 'streaming', 3990, 'Premium', 'https://minhaconta.globo.com', array['Entre em Minha Conta Globo', 'Abra Assinaturas', 'Toque em Cancelar e confirme']::text[], array['GLOBOPLAY', 'GLOBO PLAY']::text[], 'G', '#F0003C', '#FFFFFF', '/logos/globoplay.png', '2026-11-20'),
  ('spotify', 'Spotify Premium', 'musica', 2390, 'Individual', 'https://www.spotify.com/account/subscription/', array['Entre na sua conta pelo site do Spotify', 'Abra Gerenciar seu plano', 'Toque em Cancelar Premium']::text[], array['SPOTIFY']::text[], 'S', '#1DB954', '#FFFFFF', '/logos/spotify.png', '2026-11-20'),
  ('youtube', 'YouTube Premium', 'musica', 2690, 'Individual', 'https://www.youtube.com/paid_memberships', array['Abra Compras e assinaturas no YouTube', 'Toque em YouTube Premium', 'Escolha Desativar e confirme']::text[], array['YOUTUBE PREMIUM', 'YOUTUBEPREMIUM', 'GOOGLE YOUTUBE']::text[], 'YT', '#FF0033', '#FFFFFF', '/logos/youtube.png', '2026-11-20'),
  ('duolingo', 'Duolingo Super', 'estudo', 3490, 'Individual', 'https://play.google.com/store/account/subscriptions', array['Abra a loja onde você assinou (Google Play ou App Store)', 'Entre em Assinaturas', 'Escolha o serviço e toque em Cancelar assinatura']::text[], array['DUOLINGO']::text[], 'D', '#58CC02', '#FFFFFF', '/logos/duolingo.png', '2026-11-20'),
  ('m365', 'Microsoft 365', 'produtividade', 5100, 'Personal', 'https://account.microsoft.com/services', array['Entre em account.microsoft.com/services', 'Localize o Microsoft 365', 'Toque em Gerenciar e depois Cancelar assinatura']::text[], array['MICROSOFT 365', 'MICROSOFT*365', 'MSFT 365', 'OFFICE 365']::text[], 'M', '#EEEDF8', '#5B5FC7', '/logos/m365.png', '2026-11-20'),
  ('canva', 'Canva Pro', 'produtividade', 3500, 'Pro', 'https://www.canva.com/settings/billing-and-plans', array['Entre no Canva pelo navegador', 'Abra Configurações e depois Planos e cobrança', 'Toque em Cancelar assinatura']::text[], array['CANVA']::text[], 'C', '#7D2AE8', '#FFFFFF', '/logos/canva.png', '2026-11-20'),
  ('googleone', 'Google One', 'armazenamento', 999, 'Básico 100 GB', 'https://one.google.com/settings', array['Abra one.google.com e entre em Configurações', 'Toque em Cancelar assinatura', 'Confirme o cancelamento']::text[], array['GOOGLE ONE', 'GOOGLE STORAGE', 'GOOGLEONE']::text[], '1', '#FFFFFF', '#1A73E8', '/logos/googleone.png', '2026-11-20'),
  ('icloud', 'iCloud+', 'armazenamento', 590, '50 GB', 'https://support.apple.com/pt-br/HT202039', array['No iPhone, abra Ajustes e toque no seu nome', 'Entre em Assinaturas', 'Escolha iCloud+ e toque em Cancelar assinatura']::text[], array['ICLOUD', '~APPLE.COM/BILL', '~APPLE COM BILL']::text[], 'i', '#E8F1FD', '#3478F6', null, '2026-11-20'),
  ('gamepass', 'Xbox Game Pass', 'jogos', 5990, 'Premium', 'https://account.microsoft.com/services', array['Entre em account.microsoft.com/services', 'Localize o Game Pass', 'Toque em Gerenciar e depois Cancelar assinatura']::text[], array['XBOX GAME PASS', 'GAME PASS', 'XBOX']::text[], 'X', '#107C10', '#FFFFFF', '/logos/gamepass.png', '2026-11-20'),
  ('smartfit', 'Smart Fit', 'saude', 15990, 'Black', 'https://www.smartfit.com.br', array['Entre no app ou site da academia', 'Abra Meu plano', 'Siga a opção de cancelamento indicada pela academia']::text[], array['SMARTFIT', 'SMART FIT']::text[], 'SF', '#FFC20E', '#1F1F1F', '/logos/smartfit.png', '2026-11-20')
on conflict (id) do update set logo = coalesce(public.servicos.logo, excluded.logo);
