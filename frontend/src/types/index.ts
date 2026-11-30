export interface Branch {
  id: number;
  code: string;
  name: string;
}

export type UserRole = 'PRINCIPAL' | 'HOD';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  branch_id: number | null;
  branch?: Branch | null;
  branch_name?: string | null;
  is_active?: boolean;
  must_change_password?: boolean;
  token_version?: number;
  created_at?: string;
  updated_at?: string;
}

export type VisibilityScope = 'COLLEGE_WIDE' | 'BRANCH_SPECIFIC' | 'PUBLIC' | 'INTERNAL';

export type NoticeStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'UNPUBLISHED';

export type AttachmentType = 'none' | 'image' | 'pdf';

export type AttachmentProvider = 'basepic' | null;

export interface AttachmentValidationResult {
  valid: boolean;
  reachable: boolean;
  statusCode?: number;
  attachmentType: 'image' | 'pdf';
  attachmentUrl: string;
  attachmentName: string;
  attachmentProvider: 'basepic';
  isDirectFile: boolean;
  isHtmlSharePage: boolean;
  embeddable: boolean;
  contentType: string | null;
  warning?: string;
  message: string;
}

export interface Notice {
  id: number;
  title: string;
  description?: string;
  content?: string;
  category: string;
  notice_date?: string;
  visibility_scope?: VisibilityScope;
  scope?: VisibilityScope;
  branch_id: number | null;
  branch_name?: string | null;
  branch?: Branch | null;
  attachmentType?: AttachmentType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentProvider?: AttachmentProvider;
  // Legacy local attachment fields retained read-only for backwards compatibility
  document_name?: string | null;
  document_path?: string | null;
  attachment_path?: string | null;
  document_key?: string | null;
  is_important?: number;
  author_name?: string;
  status?: NoticeStatus;
  rejection_reason?: string | null;
  published_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface NoticeWritePayload {
  title: string;
  description: string;
  category: string;
  notice_date: string;
  visibility_scope: 'COLLEGE_WIDE' | 'BRANCH_SPECIFIC';
  branch_id?: number | null;
  is_important?: 0 | 1;
  requested_action?: 'PUBLISH' | 'SUBMIT' | 'DRAFT';
  status?: NoticeStatus;
  attachmentType: AttachmentType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  removeAttachment?: boolean;
}

export interface BranchHODInfo {
  branch: Branch;
  hod: {
    id: number;
    name: string;
    email: string;
    branch_id?: number | null;
    is_active: boolean;
    must_change_password?: boolean;
    created_at?: string;
    updated_at?: string;
  } | null;
}

export interface AuditLog {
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
