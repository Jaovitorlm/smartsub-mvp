import { type Preferencias, RegrasDeConta, type Usuario } from "@/domain/Usuario";
import { ErroNaoEncontrado } from "@/domain/erros";
import type { RepositorioDeAssinaturas, RepositorioDeUsuarios } from "./portas";

/** UC09, UC12 e UC13. (UC01 e UC02 são feitos pelo provedor de identidade; as regras ficam em RegrasDeConta.) */
export class ContaService {
  constructor(
    private readonly usuarios: RepositorioDeUsuarios,
    private readonly assinaturas: RepositorioDeAssinaturas,
  ) {}

  async perfil(usuarioId: string): Promise<Usuario> {
    const u = await this.usuarios.buscar(usuarioId);
    if (!u) throw new ErroNaoEncontrado("Perfil não encontrado.");
    return u;
  }

  /** UC09 (antecedência padrão) e UC12 (texto ampliado / alto contraste). */
  async atualizarPreferencias(usuarioId: string, p: Partial<Preferencias>): Promise<void> {
    RegrasDeConta.validarPreferencias(p);
    await this.usuarios.atualizarPreferencias(usuarioId, { ...p, nome: p.nome?.trim() });
  }

  /**
   * UC09 passo 5: aplica a nova antecedência também às assinaturas que estavam com a antecedência anterior,
   * para que "passe a avisar com a nova antecedência" sem sobrescrever ajustes individuais.
   */
  async alterarAntecedenciaPadrao(usuarioId: string, dias: number): Promise<number> {
    RegrasDeConta.validarPreferencias({ antecedenciaAlertaDias: dias });
    const u = await this.perfil(usuarioId);
    const anteriores = (await this.assinaturas.listarDoUsuario(usuarioId)).filter((a) => a.estaAtiva && a.antecedenciaAlertaDias === u.antecedenciaAlertaDias);
    for (const a of anteriores) a.editar({ antecedenciaAlertaDias: dias });
    if (anteriores.length) await this.assinaturas.salvarVarias(anteriores);
    await this.usuarios.atualizarPreferencias(usuarioId, { antecedenciaAlertaDias: dias });
    return anteriores.length;
  }

  async concluirOnboarding(usuarioId: string, p: Pick<Preferencias, "textoAmpliado" | "altoContraste">): Promise<void> {
    await this.usuarios.atualizarPreferencias(usuarioId, { ...p, onboardingConcluido: true });
  }

  /** UC13: elimina conta, assinaturas e demais dados pessoais (exclusão em cascata no banco). */
  async excluirConta(usuarioId: string): Promise<void> {
    await this.usuarios.excluir(usuarioId);
  }
}
