/** Erro de regra de negócio: a mensagem é mostrada ao usuário. */
export class ErroDeValidacao extends Error {
  constructor(
    message: string,
    public readonly campo?: string,
  ) {
    super(message);
    this.name = "ErroDeValidacao";
  }
}

export class ErroNaoEncontrado extends Error {
  constructor(message = "Registro não encontrado.") {
    super(message);
    this.name = "ErroNaoEncontrado";
  }
}

export class ErroDePermissao extends Error {
  constructor(message = "Você não tem permissão para esta ação.") {
    super(message);
    this.name = "ErroDePermissao";
  }
}
