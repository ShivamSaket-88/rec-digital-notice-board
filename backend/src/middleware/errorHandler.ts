import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction): void => {
  console.error('[Server Error Caught]:', err.stack || err.message);
  
  const status = err.status || (err.statusCode ? err.statusCode : 500);
  const message = err.message || 'Something went wrong. Please try again.';

  res.status(status).json({
    success: false,
    message,
  });
};
