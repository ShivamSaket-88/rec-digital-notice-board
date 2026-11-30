import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticateJWT, requirePrincipal } from '../middleware/auth.js';

const router = Router();

// Viewing all HOD accounts (Principal only)
router.get('/hods', authenticateJWT, requirePrincipal, authController.listHODs);

// Creating an HOD account (Principal only)
router.post('/hods', authenticateJWT, requirePrincipal, authController.createHOD);

// Updating a selected HOD's profile (Principal only)
router.put('/hods/:id', authenticateJWT, requirePrincipal, authController.updateHOD);

// Resetting an HOD's password (Principal only)
router.post('/hods/:id/reset-password', authenticateJWT, requirePrincipal, authController.resetHODPassword);

// Activating or deactivating an HOD account (Principal only)
router.put('/hods/:id/status', authenticateJWT, requirePrincipal, authController.toggleHODStatus);
router.patch('/hods/:id/status', authenticateJWT, requirePrincipal, authController.toggleHODStatus);

export default router;
