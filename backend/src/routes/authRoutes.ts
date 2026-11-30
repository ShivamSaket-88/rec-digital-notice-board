import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticateJWT, requirePrincipal, requireAdminRole } from '../middleware/auth.js';

const router = Router();

// Public: Setup status & initial principal setup
router.get('/setup-status', authController.getSetupStatus);
router.post('/setup-principal', authController.setupInitialPrincipal);

// Public: User Login
router.post('/login', authController.login);

// Authenticated: Profile & Password Management
router.get('/me', authenticateJWT, authController.getMe);
router.get('/profile', authenticateJWT, authController.getMe);
router.put('/profile', authenticateJWT, authController.updateMyProfile);
router.put('/change-password', authenticateJWT, authController.changeMyPassword);
router.put('/profile/password', authenticateJWT, authController.changeMyPassword);

// Authenticated (Admin): Workflow Settings
router.get('/settings', authenticateJWT, requireAdminRole, authController.getSettings);
router.put('/settings', authenticateJWT, requirePrincipal, authController.updateSettings);

// Principal Only: HOD Management
router.get('/hods', authenticateJWT, requirePrincipal, authController.listHODs);
router.post('/hods', authenticateJWT, requirePrincipal, authController.createHOD);
router.put('/hods/:id', authenticateJWT, requirePrincipal, authController.updateHOD);
router.patch('/hods/:id/status', authenticateJWT, requirePrincipal, authController.toggleHODStatus);
router.put('/hods/:id/status', authenticateJWT, requirePrincipal, authController.toggleHODStatus);
router.post('/hods/:id/reset-password', authenticateJWT, requirePrincipal, authController.resetHODPassword);

// Principal Only: System Audit Logs
router.get('/audit-logs', authenticateJWT, requirePrincipal, authController.getAuditLogs);

export default router;
