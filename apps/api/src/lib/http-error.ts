export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }

  static badRequest(message: string, details?: unknown) {
    return new HttpError(400, "bad_request", message, details);
  }
  static unauthorized(message = "Unauthorized") {
    return new HttpError(401, "unauthorized", message);
  }
  static notFound(what = "Resource") {
    return new HttpError(404, "not_found", `${what} not found`);
  }
  static unavailable(message: string) {
    return new HttpError(503, "unavailable", message);
  }
}
