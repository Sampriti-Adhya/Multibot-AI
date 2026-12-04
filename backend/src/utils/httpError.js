// An error that carries an HTTP status, so routes can simply `throw new HttpError(404, "Not found.")`.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}
