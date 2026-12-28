export interface AppError extends Error {
  status: number;
}

export const appError = (status: number, message: string): AppError =>
  Object.assign(new Error(message), { status });
