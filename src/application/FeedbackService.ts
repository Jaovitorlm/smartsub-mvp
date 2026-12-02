import { criarFeedback } from "@/domain/Feedback";
import { ErroDePermissao, ErroNaoEncontrado } from "@/domain/erros";
import type { RepositorioDeFeedbacks, RepositorioDeUsuarios } from "./portas";

/** Bug e sugestão pelo botão flutuante: o usuário envia; o administrador lê e marca como resolvido. */
export class FeedbackService {
  constructor(
    private readonly feedbacks: RepositorioDeFeedbacks,
    private readonly usuarios: RepositorioDeUsuarios,
  ) {}

  async enviar(usuarioId: string, entrada: Parameters<typeof criarFeedback>[1]): Promise<void> {
    await this.feedbacks.registrar(criarFeedback(usuarioId, entrada));
  }

  async listarAbertos(adminId: string) {
    await this.exigirAdmin(adminId);
    return this.feedbacks.listarAbertos();
  }

  async detalhar(adminId: string, id: string) {
    await this.exigirAdmin(adminId);
    const f = await this.feedbacks.buscar(id);
    if (!f) throw new ErroNaoEncontrado("Feedback não encontrado.");
    return f;
  }

  async resolver(adminId: string, id: string): Promise<void> {
    await this.exigirAdmin(adminId);
    await this.feedbacks.resolver(id);
  }

  private async exigirAdmin(usuarioId: string) {
    const u = await this.usuarios.buscar(usuarioId);
    if (!u?.ehAdmin) throw new ErroDePermissao();
  }
}
