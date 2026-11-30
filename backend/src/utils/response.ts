import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function sendSuccess<T>(res: Response, data: T, message?: string, statusCode = 200): Response {
  const body: ApiResponse<T> = {
    success: true,
    ...(message ? { message } : {}),
    data,
  };
  return res.status(statusCode).json(body);
}

export function sendError(res: Response, message: string, statusCode = 400, details?: any): Response {
  const body: ApiResponse = {
    success: false,
    message,
    ...(details ? { error: typeof details === 'string' ? details : JSON.stringify(details) } : {}),
  };
  return res.status(statusCode).json(body);
}

export function sendPaginated<T>(
  res: Response,
  data: T[],
  page: number,
  limit: number,
  total: number,
  message?: string
): Response {
  const totalPages = Math.ceil(total / limit) || 1;
  const body: ApiResponse<T[]> = {
    success: true,
    ...(message ? { message } : {}),
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
  return res.status(200).json(body);
}
