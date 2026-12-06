export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg: string, code = 'BAD_REQUEST', details?: unknown) =>
  new AppError(400, msg, code, details);

export const unauthorized = (msg = 'Authentication required', code = 'UNAUTHORIZED') =>
  new AppError(401, msg, code);

export const forbidden = (msg = 'Insufficient permissions', code = 'FORBIDDEN') =>
  new AppError(403, msg, code);

export const notFound = (msg = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(404, msg, code);

export const conflict = (msg: string, code = 'CONFLICT', details?: unknown) =>
  new AppError(409, msg, code, details);
