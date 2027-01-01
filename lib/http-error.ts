export class HttpError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function errorStatus(error: unknown, fallback = 400) {
  return error instanceof HttpError ? error.status : fallback;
}
