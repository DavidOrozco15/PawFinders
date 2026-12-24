/** Error del panel que se le responde a la página, con su código de HTTP. */
export class PanelError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}
