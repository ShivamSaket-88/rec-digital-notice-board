import React, { useState } from 'react';
import { X, Copy, Check, Terminal, Cloud, Database, ShieldCheck, Download, Lock } from 'lucide-react';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SetupGuideModal: React.FC<SetupGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'security' | 'local' | 'aws' | 'schema'>('security');
  const [copied, setCopied] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (text: string, id: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    }
  };

  const envContent = `# Server Configuration
PORT=3000
JWT_SECRET=<your_strong_random_jwt_secret>

# MongoDB Atlas (Server-side only — never commit real credentials)
MONGODB_CLUSTER_NAME=RECnoticeboard
MONGODB_DB_NAME=rec_rewa_notice_board
MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster-host>/<db_name>?retryWrites=true&w=majority

# MySQL Database (AWS RDS or Local MySQL)
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=<your_secure_password>
DB_NAME=rec_rewa_notice_board

# AWS S3 Storage (Production on EC2)
AWS_REGION=ap-south-1
AWS_S3_BUCKET=<your_s3_bucket_name>
# On EC2 with IAM Role attached, access keys are NOT required.
USE_LOCAL_STORAGE=1`;

  const schemaContent = `-- =========================================================================
-- REC REWA DIGITAL NOTICE BOARD - MYSQL DATABASE SCHEMA
-- Institute: Rewa Engineering College, Rewa (M.P.) (Established 1964)
-- Role-Based Admin: Principal (Super Admin) & 5 Branch HODs
-- =========================================================================

CREATE DATABASE IF NOT EXISTS rec_rewa_notice_board;
USE rec_rewa_notice_board;

-- 1. Branches Table (Exactly 5 engineering branches)
CREATE TABLE IF NOT EXISTS branches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO branches (id, code, name) VALUES
(1, 'CSE', 'Computer Science and Engineering'),
(2, 'EC', 'Electronics and Communication Engineering'),
(3, 'EE', 'Electrical Engineering'),
(4, 'CE', 'Civil Engineering'),
(5, 'ME', 'Mechanical Engineering')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- 2. Users Table (Principal & HODs)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('PRINCIPAL', 'HOD') NOT NULL,
    branch_id INT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Notices Table (College-wide & Branch-specific)
CREATE TABLE IF NOT EXISTS notices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(50) NOT NULL,
    notice_date DATE NOT NULL,
    visibility_scope ENUM('COLLEGE_WIDE', 'BRANCH_SPECIFIC') NOT NULL DEFAULT 'COLLEGE_WIDE',
    branch_id INT NULL,
    document_key VARCHAR(255) NULL,
    document_name VARCHAR(255) NULL,
    document_path VARCHAR(2048) NULL,
    is_important TINYINT(1) NOT NULL DEFAULT 0,
    status ENUM('DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'UNPUBLISHED') NOT NULL DEFAULT 'DRAFT',
    rejection_reason TEXT NULL,
    created_by INT NULL,
    updated_by INT NULL,
    approved_by INT NULL,
    published_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    user_name VARCHAR(100) NOT NULL,
    user_role VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    details TEXT NOT NULL,
    ip_address VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;

  const securityCheckpoints = [
    { title: '1. Authentication', desc: 'Secure JWT verification with expiration and constant-time bcrypt verification.' },
    { title: '2. Authorization (RBAC)', desc: 'Strict admin-only role guards on notice creation, editing, status toggling, and deletion.' },
    { title: '3. Password Security', desc: 'Bcrypt cryptographic salted hashing (10 rounds). Plaintext passwords never stored or logged.' },
    { title: '4. API Security & DTOs', desc: 'Public endpoints filter database fields to safe public DTOs (id, title, desc, date, category, doc).' },
    { title: '5. Database Security', desc: 'Prepared parameterized queries throughout; MySQL RDS isolated from direct public traffic.' },
    { title: '6. File Upload Security', desc: 'Strict whitelist (PDF, DOC, DOCX, JPG, PNG). Cryptographic storage names prevent path traversal and execution.' },
    { title: '7. AWS IAM Least Privilege', desc: 'EC2 communicates with S3 via attached IAM instance profile (zero hardcoded access keys in code).' },
    { title: '8. S3 Bucket Security', desc: 'Decoupled cloud asset storage; bucket is not publicly writable; content dished via secure URLs.' },
    { title: '9. RDS Network Isolation', desc: 'Inbound MySQL port 3306 restricted solely to EC2 security group inside AWS VPC private subnet.' },
    { title: '10. Environment Variables', desc: '.env ignored in Git repository (.gitignore); zero secrets exposed to client bundle.' },
    { title: '11. Error Masking', desc: 'Generic errors returned to public client. Internal stack traces and database errors never exposed.' },
    { title: '12. Rate Limiting', desc: 'Express rate limiters mitigate DDoS and brute-force password guessing attacks on /api/auth/login.' },
    { title: '13. Security Headers (Helmet)', desc: 'Helmet enforces strict Content Security Policy, X-Content-Type-Options, Frameguards, and disables x-powered-by.' },
    { title: '14. SQL Injection Interception', desc: 'Eliminates raw text concatenations; input treated strictly as literal parameters.' },
    { title: '15. XSS Protection', desc: 'Sanitizes title and description text; strips active script tags, onload, and javascript: protocols.' },
    { title: '16. Student Privacy by Default', desc: 'Zero student personal accounts, zero student phone numbers, zero home addresses stored or exposed.' },
    { title: '17. Admin Privacy Guard', desc: 'Admin email, phone, and credentials never returned from public APIs or rendered on public notice board.' },
    { title: '18. Clean Initial State', desc: 'Zero dummy/fake announcements; starts completely empty with "No notices available."' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="relative bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="bg-blue-950 text-white p-5 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              <span>REC Rewa Portal Architecture & Security Audit</span>
            </h3>
            <p className="text-xs text-blue-200 mt-0.5">
              Privacy-First Design, 18-Point Security Review & AWS Deployment Manual
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-blue-200 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold px-4 pt-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('security')}
            className={`pb-2.5 px-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'security'
                ? 'border-blue-900 text-blue-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>18-Point Security Review</span>
          </button>

          <button
            onClick={() => setActiveTab('local')}
            className={`pb-2.5 px-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'local'
                ? 'border-blue-900 text-blue-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>10-Step Local Setup</span>
          </button>

          <button
            onClick={() => setActiveTab('aws')}
            className={`pb-2.5 px-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'aws'
                ? 'border-blue-900 text-blue-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Cloud className="w-4 h-4" />
            <span>AWS Deployment</span>
          </button>

          <button
            onClick={() => setActiveTab('schema')}
            className={`pb-2.5 px-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'schema'
                ? 'border-blue-900 text-blue-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Database Schema (.sql)</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700 leading-relaxed">
          {/* TAB 1: 18-POINT SECURITY REVIEW */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 text-emerald-950 flex items-start space-x-3">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-sm block mb-0.5">
                    Privacy-First & Zero-Trust Architectural Verification:
                  </span>
                  <p className="leading-relaxed">
                    This portal enforces strict data minimization. Public notice boards display solely approved institutional notifications. Zero personal student data or admin login credentials are leaked across public APIs.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {securityCheckpoints.map((item, idx) => (
                  <div key={idx} className="bg-white border border-slate-200 rounded-lg p-3 shadow-xs space-y-1">
                    <span className="font-bold text-slate-900 text-xs block text-blue-950">
                      {item.title}
                    </span>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: LOCAL SETUP */}
          {activeTab === 'local' && (
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900">
                10-Step Local Development Execution:
              </h4>

              <ol className="space-y-3 list-decimal pl-4">
                <li>
                  <strong>Install Dependencies:</strong>
                  <pre className="bg-slate-900 text-emerald-400 p-2.5 rounded font-mono text-[11px] mt-1">
                    npm install
                  </pre>
                </li>

                <li>
                  <strong>Create MySQL Database:</strong>
                  <pre className="bg-slate-900 text-emerald-400 p-2.5 rounded font-mono text-[11px] mt-1">
                    CREATE DATABASE rec_rewa_portal;
                  </pre>
                </li>

                <li>
                  <strong>Execute Database Tables:</strong>
                  <p className="text-slate-600 mt-0.5">Run <code className="bg-slate-100 px-1 py-0.5 rounded">schema.sql</code> into <code className="bg-slate-100 px-1 py-0.5 rounded">rec_rewa_portal</code>.</p>
                </li>

                <li>
                  <strong>Configure Environment Variables (.env):</strong>
                  <div className="relative mt-1">
                    <pre className="bg-slate-900 text-slate-200 p-3 rounded font-mono text-[11px] overflow-x-auto">
                      {envContent}
                    </pre>
                    <button
                      onClick={() => handleCopy(envContent, 'env')}
                      className="absolute top-2 right-2 px-2 py-1 bg-slate-800 text-slate-300 hover:text-white rounded text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      {copied === 'env' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copied === 'env' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </li>

                <li>
                  <strong>Admin Account Seeding:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Admin credentials are created with bcrypt hashing in the <code className="bg-slate-100 px-1 py-0.5 rounded">admins</code> table.
                  </p>
                </li>

                <li>
                  <strong>Start Full-Stack Server:</strong>
                  <pre className="bg-slate-900 text-emerald-400 p-2.5 rounded font-mono text-[11px] mt-1">
                    npm run dev
                  </pre>
                  <p className="text-slate-500 mt-1">App runs on port 3000.</p>
                </li>

                <li>
                  <strong>Verify Clean Empty State:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Notice Board displays: <em>"Digital Notice Board — No notices available."</em>
                  </p>
                </li>

                <li>
                  <strong>Admin Login:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Click Admin Login. Enter credentials to access dashboard.
                  </p>
                </li>

                <li>
                  <strong>Publish Official Notice:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Acknowledge the privacy advisory, fill notice details, attach optional PDF, and click Publish.
                  </p>
                </li>

                <li>
                  <strong>Verify on Public Board:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Switch to Public Board. The newly published notice is live with formatted date, category, and PDF download button!
                  </p>
                </li>
              </ol>
            </div>
          )}

          {/* TAB 3: AWS DEPLOYMENT */}
          {activeTab === 'aws' && (
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900">
                AWS Production Architecture (EC2, RDS, S3, IAM):
              </h4>

              <div className="space-y-3">
                <div className="border border-slate-200 rounded-lg p-3">
                  <h5 className="font-bold text-slate-900 mb-1">1. AWS RDS MySQL:</h5>
                  <p className="text-slate-600">
                    Create MySQL 8.0 RDS instance in a private VPC subnet. Set Security Group to allow inbound port 3306 ONLY from the EC2 instance. Execute schema.sql.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-lg p-3">
                  <h5 className="font-bold text-slate-900 mb-1">2. AWS S3 Bucket:</h5>
                  <p className="text-slate-600">
                    Create bucket <code className="bg-slate-100 px-1 py-0.5 rounded">rec-rewa-documents-bucket</code>. Configure object lifecycle and serve via CloudFront with HTTPS.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-lg p-3">
                  <h5 className="font-bold text-slate-900 mb-1">3. AWS IAM Instance Profile:</h5>
                  <p className="text-slate-600">
                    Attach an IAM Role with least-privilege permissions (<code className="bg-slate-100 px-1 py-0.5 rounded">s3:PutObject</code>, <code className="bg-slate-100 px-1 py-0.5 rounded">s3:GetObject</code>, <code className="bg-slate-100 px-1 py-0.5 rounded">s3:DeleteObject</code>) to the EC2 instance. Zero static access keys in source code.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-lg p-3">
                  <h5 className="font-bold text-slate-900 mb-1">4. AWS EC2 Instance Deployment:</h5>
                  <pre className="bg-slate-900 text-emerald-400 p-2.5 rounded font-mono text-[11px] mt-1">
{`git clone <repo> && cd rec-rewa-portal
npm install
npm run build
pm2 start tsx --name "rec-portal" -- server.ts`}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SCHEMA */}
          {activeTab === 'schema' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900">
                  MySQL 8.0 DDL & DML Script:
                </h4>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleCopy(schemaContent, 'schema')}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs flex items-center gap-1 cursor-pointer"
                  >
                    {copied === 'schema' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied === 'schema' ? 'Copied' : 'Copy SQL'}</span>
                  </button>
                  <a
                    href="/api/schema"
                    download="rec_rewa_digital_notice_board.sql"
                    className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .sql</span>
                  </a>
                </div>
              </div>

              <pre className="bg-slate-950 text-emerald-300 p-4 rounded-lg font-mono text-[11px] overflow-x-auto leading-relaxed border border-slate-800 max-h-96">
                {schemaContent}
              </pre>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-lg text-xs cursor-pointer"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
