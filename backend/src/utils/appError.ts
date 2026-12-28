export interface AppError extends Error {
  status: number;
}

export const appError = (status: number, message: string): AppError =>
  Object.assign(new Error(message), { status });

/** 是否為 appError 建立的錯誤，訊息可以直接給前端 */
export const isAppError = (err: unknown): err is AppError =>
  err instanceof Error && 'status' in err;
