import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../config/database.js';
import { signUserToken } from '../middleware/auth.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authController = {
  /**
   * Check system setup status: returns whether initial Principal is already created
   */
  async getSetupStatus(_req: Request, res: Response): Promise<void> {
    try {
      const hasPrincipal = db.hasAnyPrincipal();
      res.status(200).json({
        success: true,
        isConfigured: hasPrincipal,
      });
    } catch (error: any) {
      console.error('[authController.getSetupStatus] Error:', error);
      res.status(500).json({ success: false, message: 'Server error checking setup status.' });
    }
  },

  /**
   * Initial Setup: Secure Initial Principal Creation
   */
  async setupInitialPrincipal(req: Request, res: Response): Promise<void> {
    try {
      if (db.hasAnyPrincipal()) {
        res.status(400).json({
          success: false,
          message: 'Principal account is already configured. Please sign in.',
        });
        return;
      }

      const { name, email, password } = req.body;
      if (!name || !email || !password || typeof password !== 'string' || password.length < 8) {
        res.status(400).json({
          success: false,
          message: 'Valid name, email, and a secure password (minimum 8 characters) are required.',
        });
        return;
      }

      if (!EMAIL_REGEX.test(email.trim())) {
        res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.',
        });
        return;
      }

      const principal = db.createPrincipal({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      db.logAudit({
        user_id: principal.id,
        user_name: principal.name,
        user_role: 'PRINCIPAL',
        action: 'INITIAL_SETUP',
        details: `Initial Principal account setup completed for ${principal.email}`,
        ip_address: req.ip,
      });

      const token = signUserToken({
        id: principal.id,
        name: principal.name,
        email: principal.email,
        role: 'PRINCIPAL',
        branch_id: null,
        token_version: principal.token_version,
      });

      res.status(201).json({
        success: true,
        message: 'Principal account created successfully.',
        token,
        user: {
          id: principal.id,
          name: principal.name,
          email: principal.email,
          role: principal.role,
          branch_id: null,
          branch: null,
          is_active: principal.is_active === 1,
          must_change_password: principal.must_change_password === 1,
          created_at: principal.created_at,
          updated_at: principal.updated_at,
        },
      });
    } catch (error: any) {
      console.error('[authController.setupInitialPrincipal] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to setup Principal account.',
      });
    }
  },

  /**
   * Secure User Login (Principal or HOD)
   */
  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;
      if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({
          success: false,
          message: 'Both email and password are required.',
        });
        return;
      }

      const sanitizedEmail = email.trim().toLowerCase();
      const user = db.getUserByEmail(sanitizedEmail);
      const GENERIC_AUTH_ERROR = 'Invalid email or password. Please try again.';

      if (!user) {
        // Run dummy hash to mitigate timing attacks against non-existent accounts
        bcrypt.compareSync(password, '$2b$10$abcdefghijklmnopqrstuuNOPQRSTUVWXYZ01234567890123456789');
        res.status(401).json({
          success: false,
          message: GENERIC_AUTH_ERROR,
        });
        return;
      }

      if (user.is_active !== 1) {
        res.status(403).json({
          success: false,
          message: 'Your account has been deactivated by the Principal administrator. Please contact administration.',
        });
        return;
      }

      const passwordMatch = bcrypt.compareSync(password, user.password_hash);
      if (!passwordMatch) {
        res.status(401).json({
          success: false,
          message: GENERIC_AUTH_ERROR,
        });
        return;
      }

      const branch = user.branch_id ? db.getBranchById(user.branch_id) : null;

      // Log successful login
      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'USER_LOGIN',
        details: `${user.role} logged in (${user.email}${branch ? ` - ${branch.code}` : ''})`,
        ip_address: req.ip,
      });

      // Generate signed JWT token with live token version
      const token = signUserToken({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branch_id: user.branch_id,
        token_version: user.token_version,
      });

      res.status(200).json({
        success: true,
        message: 'Authentication successful.',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          branch_id: user.branch_id,
          branch: branch ? { id: branch.id, code: branch.code, name: branch.name } : null,
          is_active: user.is_active === 1,
          must_change_password: user.must_change_password === 1,
          created_at: user.created_at,
          updated_at: user.updated_at,
        },
      });
    } catch (error: any) {
      console.error('[authController.login] Server authentication error:', error);
      res.status(500).json({
        success: false,
        message: 'A secure authentication error occurred. Please try again later.',
      });
    }
  },

  /**
   * Get Current Authenticated User Profile
   */
  async getMe(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized session.' });
      return;
    }

    const user = db.getUserById(req.user.id);
    if (!user || user.is_active !== 1) {
      res.status(401).json({ success: false, message: 'Account is invalid or deactivated.' });
      return;
    }

    const branch = user.branch_id ? db.getBranchById(user.branch_id) : null;

    res.status(200).json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branch_id: user.branch_id,
        branch: branch ? { id: branch.id, code: branch.code, name: branch.name } : null,
        is_active: user.is_active === 1,
        must_change_password: user.must_change_password === 1,
        created_at: user.created_at,
        updated_at: user.updated_at,
      },
    });
  },

  /**
   * Authenticated User: Update Own Profile (Name & Email)
   */
  async updateMyProfile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized session.' });
        return;
      }

      const { name, email } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        res.status(400).json({
          success: false,
          message: 'A valid full name (minimum 2 characters) is required.',
        });
        return;
      }

      if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        res.status(400).json({
          success: false,
          message: 'A valid email address is required.',
        });
        return;
      }

      const sanitizedEmail = email.trim().toLowerCase();
      const existingUserWithEmail = db.getUserByEmail(sanitizedEmail);
      if (existingUserWithEmail && existingUserWithEmail.id !== req.user.id) {
        res.status(400).json({
          success: false,
          message: 'This email address is already registered to another account.',
        });
        return;
      }

      const oldUser = db.getUserById(req.user.id);
      const updatedUser = db.updateUser(req.user.id, {
        name: name.trim(),
        email: sanitizedEmail,
      });

      db.logAudit({
        user_id: updatedUser.id,
        user_name: updatedUser.name,
        user_role: updatedUser.role,
        action: 'UPDATE_PROFILE',
        details: `${updatedUser.role} updated profile (Name: "${oldUser?.name}" -> "${updatedUser.name}", Email: "${oldUser?.email}" -> "${updatedUser.email}")`,
        ip_address: req.ip,
      });

      // Issue updated token containing new name/email
      const newToken = signUserToken({
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        branch_id: updatedUser.branch_id,
        token_version: updatedUser.token_version,
      });

      const branch = updatedUser.branch_id ? db.getBranchById(updatedUser.branch_id) : null;

      res.status(200).json({
        success: true,
        message: 'Your profile has been updated successfully.',
        token: newToken,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          branch_id: updatedUser.branch_id,
          branch: branch ? { id: branch.id, code: branch.code, name: branch.name } : null,
          is_active: updatedUser.is_active === 1,
          must_change_password: updatedUser.must_change_password === 1,
          created_at: updatedUser.created_at,
          updated_at: updatedUser.updated_at,
        },
      });
    } catch (error: any) {
      console.error('[authController.updateMyProfile] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to update profile.',
      });
    }
  },

  /**
   * Authenticated User: Change Own Password (Requires Current Password)
   */
  async changeMyPassword(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized session.' });
        return;
      }

      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || typeof currentPassword !== 'string') {
        res.status(400).json({
          success: false,
          message: 'Current password is required to confirm identity.',
        });
        return;
      }

      if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({
          success: false,
          message: 'New password must be at least 8 characters long.',
        });
        return;
      }

      const user = db.getUserById(req.user.id);
      if (!user) {
        res.status(404).json({ success: false, message: 'User record not found.' });
        return;
      }

      const isCurrentValid = bcrypt.compareSync(currentPassword, user.password_hash);
      if (!isCurrentValid) {
        res.status(400).json({
          success: false,
          message: 'The current password you entered is incorrect.',
        });
        return;
      }

      if (currentPassword === newPassword) {
        res.status(400).json({
          success: false,
          message: 'New password must be different from the current password.',
        });
        return;
      }

      // Update password hash, clear must_change_password, and bump token_version
      db.changeUserPassword(user.id, newPassword);

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'CHANGE_PASSWORD',
        details: `${user.role} (${user.email}) changed their login password.`,
        ip_address: req.ip,
      });

      // Fresh user after password change
      const freshUser = db.getUserById(user.id)!;
      const newToken = signUserToken({
        id: freshUser.id,
        name: freshUser.name,
        email: freshUser.email,
        role: freshUser.role,
        branch_id: freshUser.branch_id,
        token_version: freshUser.token_version,
      });

      res.status(200).json({
        success: true,
        message: 'Password changed successfully. Your account is secured.',
        token: newToken,
      });
    } catch (error: any) {
      console.error('[authController.changeMyPassword] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to change password.',
      });
    }
  },

  /**
   * Principal Only: List Branches and All HODs
   */
  async listHODs(_req: Request, res: Response): Promise<void> {
    try {
      const branches = db.getBranches();
      const users = db.getUsers();

      const hodsData = branches.map((branch: any) => {
        const hod = users.find((u: any) => u.role === 'HOD' && u.branch_id === branch.id);
        return {
          branch: {
            id: branch.id,
            code: branch.code,
            name: branch.name,
          },
          hod: hod
            ? {
                id: hod.id,
                name: hod.name,
                email: hod.email,
                branch_id: hod.branch_id,
                is_active: hod.is_active === 1,
                must_change_password: hod.must_change_password === 1,
                created_at: hod.created_at,
                updated_at: hod.updated_at,
              }
            : null,
        };
      });

      res.status(200).json({
        success: true,
        data: hodsData,
        branches,
      });
    } catch (error: any) {
      console.error('[authController.listHODs] Error:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve HOD list.' });
    }
  },

  /**
   * Principal Only: Create HOD Account for a Branch
   */
  async createHOD(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, password, branch_id } = req.body;
      if (!name || !email || !password || !branch_id) {
        res.status(400).json({
          success: false,
          message: 'All fields (name, email, password, and branch) are required.',
        });
        return;
      }

      if (!EMAIL_REGEX.test(email.trim())) {
        res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.',
        });
        return;
      }

      if (typeof password !== 'string' || password.length < 6) {
        res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters long.',
        });
        return;
      }

      const branchIdNum = Number(branch_id);
      const newHod = db.createHOD({
        name,
        email,
        password,
        branch_id: branchIdNum,
      });

      const branch = db.getBranchById(branchIdNum);

      db.logAudit({
        user_id: req.user!.id,
        user_name: req.user!.name,
        user_role: req.user!.role,
        action: 'CREATE_HOD',
        details: `Created HOD account for ${newHod.name} in ${branch?.code} (${newHod.email})`,
        ip_address: req.ip,
      });

      res.status(201).json({
        success: true,
        message: `HOD account for ${branch?.name} (${branch?.code}) created successfully.`,
        data: {
          id: newHod.id,
          name: newHod.name,
          email: newHod.email,
          role: newHod.role,
          branch_id: newHod.branch_id,
          is_active: newHod.is_active === 1,
          must_change_password: newHod.must_change_password === 1,
        },
      });
    } catch (error: any) {
      console.error('[authController.createHOD] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to create HOD account.',
      });
    }
  },

  /**
   * Principal Only: Update HOD Account (Name, Email, Assigned Branch, Status)
   */
  async updateHOD(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const targetUser = db.getUserById(id);

      if (!targetUser) {
        res.status(404).json({ success: false, message: 'HOD account not found.' });
        return;
      }

      if (targetUser.role !== 'HOD') {
        res.status(403).json({
          success: false,
          message: 'Security policy violation: Only HOD accounts can be managed via this interface.',
        });
        return;
      }

      const { name, email, branch_id, is_active } = req.body;

      if (email !== undefined && !EMAIL_REGEX.test(email.trim())) {
        res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.',
        });
        return;
      }

      const branchIdNum = branch_id !== undefined ? Number(branch_id) : undefined;
      const oldBranch = targetUser.branch_id ? db.getBranchById(targetUser.branch_id) : null;

      const updated = db.updateHOD(id, {
        name,
        email,
        branch_id: branchIdNum,
        is_active: is_active !== undefined ? (is_active ? 1 : 0) : undefined,
      });

      const newBranch = updated.branch_id ? db.getBranchById(updated.branch_id) : null;
      const branchChangeInfo =
        oldBranch?.id !== newBranch?.id
          ? ` (Branch reassigned from ${oldBranch?.code || 'None'} to ${newBranch?.code || 'None'})`
          : ` (${newBranch?.code || 'No Branch'})`;

      db.logAudit({
        user_id: req.user!.id,
        user_name: req.user!.name,
        user_role: req.user!.role,
        action: 'UPDATE_HOD_PROFILE',
        details: `Principal updated HOD ${updated.name}${branchChangeInfo} - Email: ${updated.email}, Status: ${updated.is_active === 1 ? 'Active' : 'Deactivated'}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'HOD profile updated successfully.',
        data: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          branch_id: updated.branch_id,
          branch: newBranch ? { id: newBranch.id, code: newBranch.code, name: newBranch.name } : null,
          is_active: updated.is_active === 1,
          must_change_password: updated.must_change_password === 1,
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      console.error('[authController.updateHOD] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to update HOD account.',
      });
    }
  },

  /**
   * Principal Only: Toggle HOD Active/Deactivated Status
   */
  async toggleHODStatus(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const targetUser = db.getUserById(id);

      if (!targetUser) {
        res.status(404).json({ success: false, message: 'HOD account not found.' });
        return;
      }

      if (targetUser.role !== 'HOD') {
        res.status(403).json({
          success: false,
          message: 'Security policy violation: Principal account status cannot be modified.',
        });
        return;
      }

      const { is_active } = req.body;
      const activeStatus = Boolean(is_active);

      const updated = db.updateHOD(id, {
        is_active: activeStatus ? 1 : 0,
      });

      db.logAudit({
        user_id: req.user!.id,
        user_name: req.user!.name,
        user_role: req.user!.role,
        action: 'HOD_STATUS_CHANGED',
        details: `Principal ${activeStatus ? 'activated' : 'deactivated'} HOD account for ${updated.name} (${updated.email})`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: `HOD account ${activeStatus ? 'activated' : 'deactivated'} successfully.`,
        is_active: updated.is_active === 1,
      });
    } catch (error: any) {
      console.error('[authController.toggleHODStatus] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to update HOD status.',
      });
    }
  },

  /**
   * Principal Only: Reset HOD Password
   */
  async resetHODPassword(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      const targetUser = db.getUserById(id);

      if (!targetUser) {
        res.status(404).json({ success: false, message: 'HOD account not found.' });
        return;
      }

      if (targetUser.role !== 'HOD') {
        res.status(403).json({
          success: false,
          message: 'Security policy violation: Principal account password cannot be reset via HOD management.',
        });
        return;
      }

      const { newPassword, requireChangeNextLogin } = req.body;
      let finalPassword = newPassword;

      if (!finalPassword || typeof finalPassword !== 'string' || finalPassword.trim().length === 0) {
        // Auto-generate a secure temporary password
        const randomNum = Math.floor(100000 + Math.random() * 900000);
        finalPassword = `Rewa@HOD${randomNum}`;
      } else if (finalPassword.length < 6) {
        res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters.',
        });
        return;
      }

      const mustChange = requireChangeNextLogin !== false;
      db.resetUserPassword(id, finalPassword, mustChange);

      db.logAudit({
        user_id: req.user!.id,
        user_name: req.user!.name,
        user_role: req.user!.role,
        action: 'RESET_HOD_PASSWORD',
        details: `Principal reset password for HOD ${targetUser.name} (${targetUser.email}). Mandatory password change at next login: ${mustChange}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'HOD password has been securely reset. A temporary password has been issued.',
        temporaryPassword: finalPassword,
        mustChangePassword: mustChange,
      });
    } catch (error: any) {
      console.error('[authController.resetHODPassword] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to reset password.',
      });
    }
  },

  /**
   * Principal Only: Get System Audit Logs
   */
  async getAuditLogs(_req: Request, res: Response): Promise<void> {
    try {
      const logs = db.getAuditLogs(100);
      res.status(200).json({
        success: true,
        count: logs.length,
        data: logs,
      });
    } catch (error: any) {
      console.error('[authController.getAuditLogs] Error:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve system audit logs.' });
    }
  },

  /**
   * Get System Settings
   */
  async getSettings(_req: Request, res: Response): Promise<void> {
    try {
      const settings = db.getSettings();
      res.status(200).json({
        success: true,
        data: settings,
      });
    } catch (error: any) {
      console.error('[authController.getSettings] Error:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch settings.' });
    }
  },

  /**
   * Principal Only: Update System Settings
   */
  async updateSettings(req: Request, res: Response): Promise<void> {
    try {
      const { approval_workflow_enabled } = req.body;
      const updated = db.updateSettings({
        approval_workflow_enabled: Boolean(approval_workflow_enabled),
      });

      db.logAudit({
        user_id: req.user!.id,
        user_name: req.user!.name,
        user_role: req.user!.role,
        action: 'UPDATE_SETTINGS',
        details: `Approval workflow changed to: ${updated.approval_workflow_enabled}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'Settings updated successfully.',
        data: updated,
      });
    } catch (error: any) {
      console.error('[authController.updateSettings] Error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to update settings.',
      });
    }
  },
};
