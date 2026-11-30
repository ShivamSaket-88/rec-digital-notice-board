import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { appConfig } from './appConfig.js';
import { connectMongo, disconnectMongo, getMongoDb, isMongoConnected } from './mongodb.js';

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
  // Legacy local attachment fields retained read-only for backwards compatibility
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

const DB_FILE_PATH = appConfig.paths.dataFile;
if (!fs.existsSync(path.dirname(DB_FILE_PATH))) {
  fs.mkdirSync(path.dirname(DB_FILE_PATH), { recursive: true });
}

// Exactly 5 initial engineering branches
export const INITIAL_BRANCHES: BranchRecord[] = [
  { id: 1, code: 'CSE', name: 'Computer Science and Engineering', created_at: '2026-01-01 00:00:00' },
  { id: 2, code: 'EC', name: 'Electronics and Communication Engineering', created_at: '2026-01-01 00:00:00' },
  { id: 3, code: 'EE', name: 'Electrical Engineering', created_at: '2026-01-01 00:00:00' },
  { id: 4, code: 'CE', name: 'Civil Engineering', created_at: '2026-01-01 00:00:00' },
  { id: 5, code: 'ME', name: 'Mechanical Engineering', created_at: '2026-01-01 00:00:00' },
];

export const OFFICIAL_CATEGORIES = [
  'General',
  'Examination',
  'Academic',
  'Circular',
  'Event',
  'Other',
];

const getInitialState = (): DBState => {
  return {
    branches: [...INITIAL_BRANCHES],
    users: [],
    notices: [],
    audit_logs: [],
    settings: {
      approval_workflow_enabled: true,
    },
    autoIncrement: {
      users: 1,
      notices: 1,
      audit_logs: 1,
    },
  };
};

class DatabaseManager {
  private state: DBState;
  private lastMtime: number = 0;
  private useMongo: boolean = false;
  private initialized: boolean = false;
  private mongoWriteQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.state = this.loadState();
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (!appConfig.mongodb.isConfigured) {
      console.log('[DB] MONGODB_URI not set — running with local JSON persistence (backend/storage/rec_portal_data.json)');
      return;
    }

    const mongo = await connectMongo();
    if (!mongo) {
      console.warn('[DB] Falling back to local JSON persistence because MongoDB connection could not be established.');
      return;
    }

    try {
      const branchesCol = mongo.collection<BranchRecord>('branches');
      const usersCol = mongo.collection<UserRecord>('users');
      const noticesCol = mongo.collection<NoticeRecord>('notices');
      const auditCol = mongo.collection<AuditLogRecord>('audit_logs');
      const metaCol = mongo.collection<{ _id: string; settings: SystemSettings; autoIncrement: DBState['autoIncrement'] }>('system_meta');

      // Ensure unique business indexes
      await Promise.all([
        branchesCol.createIndex({ id: 1 }, { unique: true }),
        branchesCol.createIndex({ code: 1 }, { unique: true }),
        usersCol.createIndex({ id: 1 }, { unique: true }),
        usersCol.createIndex({ email: 1 }, { unique: true }),
        noticesCol.createIndex({ id: 1 }, { unique: true }),
        auditCol.createIndex({ id: 1 }, { unique: true }),
      ]);

      const [existingBranches, existingUsers, existingNotices, existingLogs, existingMeta] = await Promise.all([
        branchesCol.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray(),
        usersCol.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray(),
        noticesCol.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray(),
        auditCol.find({}, { projection: { _id: 0 } }).sort({ id: -1 }).limit(500).toArray(),
        metaCol.findOne({ _id: 'portal_meta' }),
      ]);

      this.useMongo = true;

      if (existingBranches.length > 0 || existingUsers.length > 0 || existingNotices.length > 0) {
        const branches = existingBranches.length > 0 ? existingBranches : [...INITIAL_BRANCHES];
        const users = this.normalizeUsers(existingUsers);
        const maxUserId = users.reduce((max, u) => Math.max(max, u.id), 0);
        const maxNoticeId = existingNotices.reduce((max, n) => Math.max(max, n.id), 0);
        const maxAuditId = existingLogs.reduce((max, l) => Math.max(max, l.id), 0);

        this.state = {
          branches,
          users,
          notices: existingNotices,
          audit_logs: existingLogs,
          settings: {
            approval_workflow_enabled: existingMeta?.settings?.approval_workflow_enabled ?? true,
          },
          autoIncrement: {
            users: Math.max(existingMeta?.autoIncrement?.users ?? 1, maxUserId + 1),
            notices: Math.max(existingMeta?.autoIncrement?.notices ?? 1, maxNoticeId + 1),
            audit_logs: Math.max(existingMeta?.autoIncrement?.audit_logs ?? 1, maxAuditId + 1),
          },
        };
        console.log(
          `[DB] Hydrated from MongoDB (${branches.length} branches, ${users.length} users, ${existingNotices.length} notices)`
        );
      } else {
        // Brand-new MongoDB database: seed initial branches & preserve any existing local records
        await this.persistToMongo(this.cloneState(this.state));
        console.log('[DB] Initialized empty MongoDB collections with initial schema and existing records');
      }
    } catch (err) {
      console.error('[DB] Error hydrating state from MongoDB, falling back to local storage:', err);
      this.useMongo = false;
    }
  }

  public async flush(): Promise<void> {
    await this.mongoWriteQueue;
  }

  public async close(): Promise<void> {
    await this.flush();
    await disconnectMongo();
    this.useMongo = false;
  }

  public getHealthInfo() {
    return {
      storageMode: this.useMongo && isMongoConnected() ? 'mongodb' : 'local',
      mongodbConnected: isMongoConnected(),
      clusterName: appConfig.mongodb.clusterName,
      dbName: appConfig.mongodb.dbName,
    };
  }

  private cloneState(data: DBState): DBState {
    return JSON.parse(JSON.stringify(data));
  }

  private async persistToMongo(snapshot: DBState): Promise<void> {
    const mongo = getMongoDb();
    if (!mongo) return;

    const syncCollection = async <T extends { id: number }>(name: string, docs: T[]) => {
      const col = mongo.collection<T>(name);
      if (docs.length > 0) {
        const ops = docs.map(doc => ({
          replaceOne: {
            filter: { id: doc.id } as any,
            replacement: doc,
            upsert: true,
          },
        }));
        await col.bulkWrite(ops, { ordered: false });
      }
      const activeIds = docs.map(d => d.id);
      await col.deleteMany({ id: { $nin: activeIds } } as any);
    };

    await Promise.all([
      syncCollection('branches', snapshot.branches),
      syncCollection('users', snapshot.users),
      syncCollection('notices', snapshot.notices),
      syncCollection('audit_logs', snapshot.audit_logs),
      mongo.collection<{ _id: string; settings: SystemSettings; autoIncrement: DBState['autoIncrement'] }>('system_meta').replaceOne(
        { _id: 'portal_meta' },
        {
          settings: snapshot.settings,
          autoIncrement: snapshot.autoIncrement,
        },
        { upsert: true }
      ),
    ]);
  }

  private normalizeUsers(users: UserRecord[]): UserRecord[] {
    return users.map(u => ({
      ...u,
      is_active: u.is_active !== undefined ? u.is_active : 1,
      must_change_password: u.must_change_password || 0,
      token_version: u.token_version || 1,
    }));
  }

  private syncFromDisk(): DBState {
    if (this.useMongo) {
      return this.state;
    }
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const stat = fs.statSync(DB_FILE_PATH);
        if (stat.mtimeMs !== this.lastMtime) {
          const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.branches) && Array.isArray(parsed.users) && Array.isArray(parsed.notices)) {
            this.state = {
              ...getInitialState(),
              ...parsed,
              branches: parsed.branches.length ? parsed.branches : [...INITIAL_BRANCHES],
              users: this.normalizeUsers(parsed.users),
              settings: {
                approval_workflow_enabled: parsed.settings?.approval_workflow_enabled ?? true,
              },
            };
            this.lastMtime = stat.mtimeMs;
          }
        }
      }
    } catch {
      // Ignore transient file lock / read issues
    }
    return this.state;
  }

  private loadState(): DBState {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.branches) && Array.isArray(parsed.users) && Array.isArray(parsed.notices)) {
          this.lastMtime = fs.statSync(DB_FILE_PATH).mtimeMs;
          return {
            ...getInitialState(),
            ...parsed,
            branches: parsed.branches.length ? parsed.branches : [...INITIAL_BRANCHES],
            users: this.normalizeUsers(parsed.users),
            settings: {
              approval_workflow_enabled: parsed.settings?.approval_workflow_enabled ?? true,
            },
          };
        }
      }
    } catch (err) {
      console.warn('[DB] Initializing fresh state:', err);
    }

    const fresh = getInitialState();
    this.saveState(fresh);
    return fresh;
  }

  private saveState(data: DBState = this.state) {
    if (this.useMongo) {
      const snapshot = this.cloneState(data);
      this.mongoWriteQueue = this.mongoWriteQueue
        .then(() => this.persistToMongo(snapshot))
        .catch(err => {
          console.error('[DB] Failed to persist state to MongoDB:', err);
        });
      return;
    }

    try {
      fs.writeFileSync(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
      if (fs.existsSync(DB_FILE_PATH)) {
        this.lastMtime = fs.statSync(DB_FILE_PATH).mtimeMs;
      }
    } catch (err) {
      console.error('[DB] Failed to save database state:', err);
    }
  }

  // --- Branches ---

  public getBranches(): BranchRecord[] {
    this.syncFromDisk();
    return [...this.state.branches];
  }

  public getBranchById(id: number): BranchRecord | undefined {
    this.syncFromDisk();
    return this.state.branches.find(b => b.id === id);
  }

  public getBranchByCode(code: string): BranchRecord | undefined {
    this.syncFromDisk();
    return this.state.branches.find(b => b.code.toUpperCase() === code.toUpperCase());
  }

  // --- Users & Roles ---

  public getUsers(): UserRecord[] {
    this.syncFromDisk();
    return [...this.state.users];
  }

  public getUserById(id: number): UserRecord | undefined {
    this.syncFromDisk();
    return this.state.users.find(u => u.id === id);
  }

  public getUserByEmail(email: string): UserRecord | undefined {
    this.syncFromDisk();
    return this.state.users.find(u => u.email.toLowerCase() === email.toLowerCase().trim());
  }

  public getPrincipal(): UserRecord | undefined {
    this.syncFromDisk();
    return this.state.users.find(u => u.role === 'PRINCIPAL' && u.is_active === 1);
  }

  public hasAnyPrincipal(): boolean {
    this.syncFromDisk();
    return this.state.users.some(u => u.role === 'PRINCIPAL');
  }

  public getHODByBranchId(branchId: number): UserRecord | undefined {
    this.syncFromDisk();
    return this.state.users.find(u => u.role === 'HOD' && u.branch_id === branchId);
  }

  public createPrincipal(params: { name: string; email: string; password: string }): UserRecord {
    if (this.hasAnyPrincipal()) {
      throw new Error('A Principal account is already registered. Only one Principal account is permitted.');
    }
    const cleanEmail = params.email.trim().toLowerCase();
    if (this.getUserByEmail(cleanEmail)) {
      throw new Error('Email is already registered.');
    }

    const id = this.state.autoIncrement.users++;
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const password_hash = bcrypt.hashSync(params.password, 10);

    const principal: UserRecord = {
      id,
      name: params.name.trim(),
      email: cleanEmail,
      password_hash,
      role: 'PRINCIPAL',
      branch_id: null,
      is_active: 1,
      must_change_password: 0,
      token_version: 1,
      created_at: now,
      updated_at: now,
    };

    this.state.users.push(principal);
    this.saveState();
    return principal;
  }

  public createHOD(params: {
    name: string;
    email: string;
    password: string;
    branch_id: number;
  }): UserRecord {
    const branch = this.getBranchById(params.branch_id);
    if (!branch) {
      throw new Error('Invalid branch specified. Must be one of the five approved college branches.');
    }

    const existingHOD = this.getHODByBranchId(params.branch_id);
    if (existingHOD) {
      throw new Error(`An HOD account already exists for ${branch.name} (${branch.code}). Each branch can have only one HOD.`);
    }

    const cleanEmail = params.email.trim().toLowerCase();
    if (this.getUserByEmail(cleanEmail)) {
      throw new Error('Email address is already in use by another account.');
    }

    const id = this.state.autoIncrement.users++;
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const password_hash = bcrypt.hashSync(params.password, 10);

    const hod: UserRecord = {
      id,
      name: params.name.trim(),
      email: cleanEmail,
      password_hash,
      role: 'HOD',
      branch_id: params.branch_id,
      is_active: 1,
      must_change_password: 0,
      token_version: 1,
      created_at: now,
      updated_at: now,
    };

    this.state.users.push(hod);
    this.saveState();
    return hod;
  }

  public updateHOD(
    id: number,
    params: {
      name?: string;
      email?: string;
      branch_id?: number;
      is_active?: number;
      must_change_password?: number;
      bump_token_version?: boolean;
    }
  ): UserRecord {
    const user = this.getUserById(id);
    if (!user || user.role !== 'HOD') {
      throw new Error('HOD account not found.');
    }

    if (params.email) {
      const cleanEmail = params.email.trim().toLowerCase();
      const existing = this.getUserByEmail(cleanEmail);
      if (existing && existing.id !== id) {
        throw new Error('Email address is already in use by another user.');
      }
      user.email = cleanEmail;
    }

    if (params.name !== undefined && params.name.trim().length > 0) {
      user.name = params.name.trim();
    }

    if (params.branch_id !== undefined && params.branch_id !== user.branch_id) {
      const targetBranch = this.getBranchById(params.branch_id);
      if (!targetBranch) {
        throw new Error('Invalid branch selected.');
      }
      const existingBranchHOD = this.getHODByBranchId(params.branch_id);
      if (existingBranchHOD && existingBranchHOD.id !== id) {
        throw new Error(
          `Branch ${targetBranch.code} (${targetBranch.name}) is already assigned to ${existingBranchHOD.name}. Please select an unassigned branch or reassign the existing HOD.`
        );
      }
      user.branch_id = params.branch_id;
    }

    if (params.is_active !== undefined) {
      const newStatus = params.is_active ? 1 : 0;
      if (user.is_active === 1 && newStatus === 0) {
        // Deactivating user: invalidate sessions
        user.token_version = (user.token_version || 1) + 1;
      }
      user.is_active = newStatus;
    }

    if (params.must_change_password !== undefined) {
      user.must_change_password = params.must_change_password ? 1 : 0;
    }

    if (params.bump_token_version) {
      user.token_version = (user.token_version || 1) + 1;
    }

    user.updated_at = new Date().toISOString().replace('T', ' ').substring(0, 19);
    this.saveState();
    return user;
  }

  public updateUser(
    id: number,
    params: {
      name?: string;
      email?: string;
      is_active?: number;
      must_change_password?: number;
      bump_token_version?: boolean;
    }
  ): UserRecord {
    const user = this.getUserById(id);
    if (!user) throw new Error('User not found.');

    if (params.email) {
      const cleanEmail = params.email.trim().toLowerCase();
      const existing = this.getUserByEmail(cleanEmail);
      if (existing && existing.id !== id) {
        throw new Error('Email address is already in use by another user.');
      }
      user.email = cleanEmail;
    }

    if (params.name !== undefined && params.name.trim().length > 0) {
      user.name = params.name.trim();
    }

    if (params.is_active !== undefined) {
      const newStatus = params.is_active ? 1 : 0;
      if (user.is_active === 1 && newStatus === 0) {
        user.token_version = (user.token_version || 1) + 1;
      }
      user.is_active = newStatus;
    }

    if (params.must_change_password !== undefined) {
      user.must_change_password = params.must_change_password ? 1 : 0;
    }

    if (params.bump_token_version) {
      user.token_version = (user.token_version || 1) + 1;
    }

    user.updated_at = new Date().toISOString().replace('T', ' ').substring(0, 19);
    this.saveState();
    return user;
  }

  public changeUserPassword(id: number, newPassword: string): void {
    const user = this.getUserById(id);
    if (!user) throw new Error('User not found.');
    user.password_hash = bcrypt.hashSync(newPassword, 10);
    user.must_change_password = 0;
    user.token_version = (user.token_version || 1) + 1;
    user.updated_at = new Date().toISOString().replace('T', ' ').substring(0, 19);
    this.saveState();
  }

  public resetUserPassword(id: number, newPassword: string, requireChangeNextLogin: boolean = true): void {
    const user = this.getUserById(id);
    if (!user) throw new Error('User not found.');
    user.password_hash = bcrypt.hashSync(newPassword, 10);
    user.must_change_password = requireChangeNextLogin ? 1 : 0;
    user.token_version = (user.token_version || 1) + 1;
    user.updated_at = new Date().toISOString().replace('T', ' ').substring(0, 19);
    this.saveState();
  }

  // --- Settings ---

  public getSettings(): SystemSettings {
    this.syncFromDisk();
    return { ...this.state.settings };
  }

  public updateSettings(settings: Partial<SystemSettings>): SystemSettings {
    this.syncFromDisk();
    this.state.settings = { ...this.state.settings, ...settings };
    this.saveState();
    return { ...this.state.settings };
  }

  // --- Notices ---

  public getNotices(params: {
    search?: string;
    category?: string;
    branchId?: number | 'ALL' | 'COLLEGE_WIDE';
    status?: NoticeStatus | 'ALL';
    userRole?: UserRole;
    userBranchId?: number | null;
  }): NoticeRecord[] {
    this.syncFromDisk();
    let result = [...this.state.notices];

    // Status filtering:
    // If unauthenticated or public viewer (no userRole): strictly return status === 'PUBLISHED'
    if (!params.userRole) {
      result = result.filter(n => n.status === 'PUBLISHED');
    } else if (params.userRole === 'HOD') {
      // HOD dashboard must only show notices belonging to their assigned branch
      result = result.filter(n => n.branch_id === params.userBranchId);
      if (params.status && params.status !== 'ALL') {
        result = result.filter(n => n.status === params.status);
      }
    } else if (params.userRole === 'PRINCIPAL') {
      // Principal sees all notices across all branches and college-wide
      if (params.status && params.status !== 'ALL') {
        result = result.filter(n => n.status === params.status);
      }
    }

    // Branch filter for public or principal views
    if (params.branchId !== undefined && params.branchId !== 'ALL') {
      if (params.branchId === 'COLLEGE_WIDE') {
        result = result.filter(n => n.visibility_scope === 'COLLEGE_WIDE');
      } else {
        const bId = Number(params.branchId);
        result = result.filter(n => n.branch_id === bId);
      }
    }

    // Category filter
    if (params.category && params.category !== 'All' && params.category !== 'all') {
      result = result.filter(n => n.category.toLowerCase() === params.category!.toLowerCase());
    }

    // Search query on title and description
    if (params.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      result = result.filter(
        n => n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q)
      );
    }

    // Sort newest notices first: notice_date DESC, id DESC
    result.sort((a, b) => {
      const timeA = new Date(a.notice_date).getTime();
      const timeB = new Date(b.notice_date).getTime();
      if (timeB !== timeA) return timeB - timeA;
      return b.id - a.id;
    });

    return result;
  }

  public getNoticeById(id: number): NoticeRecord | undefined {
    this.syncFromDisk();
    return this.state.notices.find(n => n.id === id);
  }

  public createNotice(data: {
    title: string;
    description: string;
    category: string;
    notice_date: string;
    visibility_scope: VisibilityScope;
    branch_id: number | null;
    attachmentType?: AttachmentType;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    attachmentProvider?: AttachmentProvider;
    document_key?: string | null;
    document_name?: string | null;
    document_path?: string | null;
    is_important?: number;
    status: NoticeStatus;
    created_by: number | null;
  }): NoticeRecord {
    if (data.visibility_scope === 'COLLEGE_WIDE') {
      data.branch_id = null;
    } else {
      if (!data.branch_id || !this.getBranchById(data.branch_id)) {
        throw new Error('Branch-specific notices must be assigned to a valid college branch.');
      }
    }

    const id = this.state.autoIncrement.notices++;
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const attachmentType: AttachmentType = data.attachmentType || 'none';
    const hasAttachment = attachmentType !== 'none' && Boolean(data.attachmentUrl);

    const newNotice: NoticeRecord = {
      id,
      title: data.title.trim(),
      description: data.description.trim(),
      category: data.category || 'General',
      notice_date: data.notice_date || now.split(' ')[0],
      visibility_scope: data.visibility_scope,
      branch_id: data.branch_id,
      attachmentType: hasAttachment ? attachmentType : 'none',
      attachmentUrl: hasAttachment ? (data.attachmentUrl || null) : null,
      attachmentName: hasAttachment ? (data.attachmentName || null) : null,
      attachmentProvider: hasAttachment ? (data.attachmentProvider || 'basepic') : null,
      document_key: data.document_key || null,
      document_name: data.document_name || null,
      document_path: data.document_path || null,
      is_important: data.is_important === 1 ? 1 : 0,
      status: data.status,
      rejection_reason: null,
      created_by: data.created_by,
      updated_by: data.created_by,
      approved_by: data.status === 'PUBLISHED' ? data.created_by : null,
      published_at: data.status === 'PUBLISHED' ? now : null,
      created_at: now,
      updated_at: now,
    };

    this.state.notices.unshift(newNotice);
    this.saveState();
    return newNotice;
  }

  public updateNotice(
    id: number,
    updates: Partial<Omit<NoticeRecord, 'id' | 'created_at'>>
  ): NoticeRecord | null {
    const index = this.state.notices.findIndex(n => n.id === id);
    if (index === -1) return null;

    const existing = this.state.notices[index];
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const scope = updates.visibility_scope ?? existing.visibility_scope;
    let branchId = updates.branch_id !== undefined ? updates.branch_id : existing.branch_id;
    if (scope === 'COLLEGE_WIDE') {
      branchId = null;
    }

    const updatedRecord: NoticeRecord = {
      ...existing,
      ...updates,
      visibility_scope: scope,
      branch_id: branchId,
      id,
      updated_at: now,
    };

    if (updates.status === 'PUBLISHED' && !existing.published_at) {
      updatedRecord.published_at = now;
    }

    this.state.notices[index] = updatedRecord;
    this.saveState();
    return updatedRecord;
  }

  public deleteNotice(id: number): boolean {
    const initialLen = this.state.notices.length;
    this.state.notices = this.state.notices.filter(n => n.id !== id);
    this.saveState();
    return this.state.notices.length < initialLen;
  }

  // --- Audit Logging ---

  public logAudit(params: {
    user_id: number | null;
    user_name: string;
    user_role: string;
    action: string;
    details: string;
    ip_address?: string | null;
  }): AuditLogRecord {
    const id = this.state.autoIncrement.audit_logs++;
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const log: AuditLogRecord = {
      id,
      user_id: params.user_id,
      user_name: params.user_name,
      user_role: params.user_role,
      action: params.action,
      details: params.details,
      ip_address: params.ip_address || null,
      created_at: now,
    };

    this.state.audit_logs.unshift(log);
    if (this.state.audit_logs.length > 500) {
      this.state.audit_logs = this.state.audit_logs.slice(0, 500);
    }
    this.saveState();
    return log;
  }

  public getAuditLogs(limit: number = 50): AuditLogRecord[] {
    this.syncFromDisk();
    return this.state.audit_logs.slice(0, limit);
  }
}

export const db = new DatabaseManager();
