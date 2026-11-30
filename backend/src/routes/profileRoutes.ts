import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticateJWT } from '../middleware/auth.js';

const router = Router();

// Viewing the authenticated user's profile
router.get('/', authenticateJWT, authController.getMe);

// Updating the authenticated user's profile
router.put('/', authenticateJWT, authController.updateMyProfile);

// Changing the authenticated user's password
router.put('/password', authenticateJWT, authController.changeMyPassword);

export default router;
