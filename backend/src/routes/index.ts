import { Router } from 'express';
import authRoutes from './authRoutes.js';
import noticeRoutes from './noticeRoutes.js';
import profileRoutes from './profileRoutes.js';
import principalRoutes from './principalRoutes.js';
import metaRoutes from './metaRoutes.js';

const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/notices', noticeRoutes);
apiRouter.use('/profile', profileRoutes);
apiRouter.use('/principal', principalRoutes);
apiRouter.use('/', metaRoutes);

export default apiRouter;
