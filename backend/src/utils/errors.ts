export class AppError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'APP_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const badRequest = (message: string, code = 'BAD_REQUEST') =>
  new AppError(400, message, code);

export const unauthorized = (message = 'Please sign in', code = 'UNAUTHORIZED') =>
  new AppError(401, message, code);

export const forbidden = (message = 'You do not have permission for this action', code = 'FORBIDDEN') =>
  new AppError(403, message, code);

export const notFound = (message = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(404, message, code);

export const conflict = (message: string, code = 'CONFLICT') =>
  new AppError(409, message, code);
