import type { Request } from 'express';

/** 有 body 的請求，Body 是驗證後的型別 */
export type BodyRequest<Body> = Request<unknown, any, Body>;

/** 網址有 :id 的請求，例如 /api/tours/:id */
export type IdRequest<Body = unknown> = Request<{ id: string }, any, Body>;
