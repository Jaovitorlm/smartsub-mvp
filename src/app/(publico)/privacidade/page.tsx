import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/icones";

export const metadata: Metadata = { title: "Termos e privacidade" };

export default function Privacidade() {
  return (
    <article className="prose">
      <Link href="/criar-conta" style={{ textDecoration: "none" }}><Logo tamanho={36} /></Link>
      <h1 style={{ fontSize: "1.3em" }}>Termos de uso e política de privacidade</h1>
      <p className="muted">Versão do MVP em validação, dezembro de 2026. Projeto acadêmico da Universidade Federal de Uberlândia.</p>

      <h2>O que o SmartSub faz</h2>
      <p>Organiza as assinaturas que você cadastra, avisa antes das renovações e mostra o caminho oficial para cancelar. O SmartSub <b>não cancela por você</b>, não faz pagamentos e não acessa sua conta bancária.</p>

      <h2>Quais dados guardamos</h2>
      <ul>
        <li>Nome e e-mail, para criar e identificar sua conta.</li>
        <li>As assinaturas que você cadastra: serviço, valor, data da cobrança, periodicidade e categoria.</li>
        <li>Suas preferências (antecedência dos avisos e acessibilidade).</li>
        <li>Se você ativar avisos, o endereço técnico de notificação do seu aparelho.</li>
      </ul>
      <p>Não pedimos CPF, telefone, número de cartão nem senha de banco.</p>

      <h2>Leitura de fatura</h2>
      <p>A foto ou o PDF da fatura é lido <b>no seu próprio aparelho</b>. O arquivo não é enviado nem armazenado: só o texto das linhas é usado para sugerir as assinaturas, e nada é salvo sem a sua conferência.</p>

      <h2>Base legal e seus direitos (LGPD)</h2>
      <p>Tratamos os dados com base no seu consentimento e para executar o serviço que você pediu. Você pode corrigir seus dados a qualquer momento e <b>excluir a conta e todos os dados</b> em Perfil › Excluir conta.</p>

      <h2>Onde os dados ficam</h2>
      <p>Em banco de dados gerenciado (Supabase), com acesso restrito por usuário e conexão criptografada.</p>

      <h2>Marcas de terceiros</h2>
      <p>Os nomes e logos dos serviços (Netflix, Spotify e outros) pertencem aos seus titulares e aparecem só para identificar o que você assina. O SmartSub não é afiliado, patrocinado nem endossado por esses serviços. Os ícones são servidos pelo próprio SmartSub, sem carregar nada dos sites deles.</p>

      <p><Link href="/criar-conta">Voltar ao cadastro</Link></p>
    </article>
  );
}
