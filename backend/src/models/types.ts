export interface BranchRecord {
  id: number;
  code: string;
  name: string;
  created_at: string;
}

export type UserRole = 'PRINCIPAL' | 'HOD';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  branch_id: number | null; // NULL for Principal, required for HOD
  is_active: number; // 1 = active, 0 = deactivated
  must_change_password?: number; // 1 = must change at next login, 0 = normal
  token_version?: number; // integer version for session invalidation
  created_at: string;
  updated_at: string;
}

export type VisibilityScope = 'COLLEGE_WIDE' | 'BRANCH_SPECIFIC';
export type NoticeStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'UNPUBLISHED';
export type AttachmentType = 'none' | 'image' | 'pdf';
export type AttachmentProvider = 'basepic' | null;

export interface NoticeRecord {
  id: number;
  title: string;
  description: string;
  category: string;
  notice_date: string; // YYYY-MM-DD
  visibility_scope: VisibilityScope;
  branch_id: number | null; // NULL for COLLEGE_WIDE, valid branch ID for BRANCH_SPECIFIC
  attachmentType?: AttachmentType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentProvider?: AttachmentProvider;
  // Legacy local attachment fields retained read-only for backwards compatibility with pre-existing records
  document_key?: string | null;
  document_name?: string | null;
  document_path?: string | null;
  is_important: number; // 0 or 1
  status: NoticeStatus;
  rejection_reason?: string | null;
  created_by: number | null;
  updated_by: number | null;
  approved_by: number | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogRecord {
  id: number;
  user_id: number | null;
  user_name: string;
  user_role: string;
  action: string;
  details: string;
  ip_address: string | null;
  created_at: string;
}

export interface SystemSettings {
  approval_workflow_enabled: boolean;
}

export interface DBState {
  branches: BranchRecord[];
  users: UserRecord[];
  notices: NoticeRecord[];
  audit_logs: AuditLogRecord[];
  settings: SystemSettings;
  autoIncrement: {
    users: number;
    notices: number;
    audit_logs: number;
  };
}

export interface AuthUserPayload {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  branch_id: number | null;
  token_version?: number;
}
