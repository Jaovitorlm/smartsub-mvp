import { ANTECEDENCIAS_PERMITIDAS, ANTECEDENCIA_PADRAO } from "./Assinatura";
import { ErroDeValidacao } from "./erros";

/**
 * Perfil do usuário. Autenticação (e-mail e senha) fica no provedor de identidade;
 * aqui ficam só as preferências. Sem CPF, telefone ou cartão (minimização de dados, LGPD).
 */
export interface Usuario {
  id: string;
  nome: string;
  email: string;
  antecedenciaAlertaDias: number;
  textoAmpliado: boolean;
  altoContraste: boolean;
  onboardingConcluido: boolean;
  consentimentoEm: string | null;
  ehAdmin: boolean;
}

export type Preferencias = Pick<Usuario, "nome" | "antecedenciaAlertaDias" | "textoAmpliado" | "altoContraste">;

export const PREFERENCIAS_PADRAO: Omit<Preferencias, "nome"> = {
  antecedenciaAlertaDias: ANTECEDENCIA_PADRAO,
  textoAmpliado: false,
  altoContraste: false,
};

export class RegrasDeConta {
  static readonly SENHA_MINIMA = 8;

  /** UC01 1b: requisitos mínimos de senha. */
  static validarSenha(senha: string): void {
    if (senha.length < this.SENHA_MINIMA) throw new ErroDeValidacao(`A senha precisa ter pelo menos ${this.SENHA_MINIMA} caracteres.`, "senha");
    if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) throw new ErroDeValidacao("A senha precisa ter letras e números.", "senha");
  }

  static validarEmail(email: string): void {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new ErroDeValidacao("Informe um e-mail válido.", "email");
  }

  /** UC01 passo 3 / 3a: sem consentimento não há conta. */
  static exigirConsentimento(consentiu: boolean): void {
    if (!consentiu) throw new ErroDeValidacao("Para criar a conta é preciso aceitar os termos de uso e a política de privacidade.", "consentimento");
  }

  /** UC09 / UC12 */
  static validarPreferencias(p: Partial<Preferencias>): void {
    if (p.nome !== undefined && (p.nome.trim().length < 2 || p.nome.length > 60)) throw new ErroDeValidacao("Informe um nome entre 2 e 60 caracteres.", "nome");
    if (p.antecedenciaAlertaDias !== undefined && !(ANTECEDENCIAS_PERMITIDAS as readonly number[]).includes(p.antecedenciaAlertaDias)) {
      throw new ErroDeValidacao("Antecedência do alerta inválida.", "antecedencia");
    }
  }
}
