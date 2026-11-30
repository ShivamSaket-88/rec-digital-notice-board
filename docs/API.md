# REC Rewa Digital Notice Board — API Documentation

Institution: **Rewa Engineering College, Rewa (M.P.)**  
Base URL: `/api`

---

## 1. Authentication & Session Management

### `GET /api/auth/setup-status`
Returns whether the initial Principal administrator account is provisioned.
- **Response (200):**
  ```json
  {
    "configured": true,
    "principal": { "id": 1, "name": "Prof. (Dr.) Rajendra Prasad Tiwari", "email": "admin@recrewa.ac.in" }
  }
  ```

### `POST /api/auth/login`
Authenticates a Principal or HOD user.
- **Rate Limit:** 30 attempts per 15 minutes.
- **Body:**
  ```json
  {
    "email": "admin@recrewa.ac.in",
    "password": "Admin@rewa200026"
  }
  ```
- **Response (200):**
  ```json
  {
    "success": true,
    "token": "jwt_token_string",
    "user": {
      "id": 1,
      "name": "Prof. (Dr.) Rajendra Prasad Tiwari",
      "email": "admin@recrewa.ac.in",
      "role": "PRINCIPAL",
      "branch_id": null,
      "is_active": true,
      "must_change_password": false
    }
  }
  ```

---

## 2. Profile Management

### `GET /api/profile`
Retrieves the authenticated user's profile details.
- **Headers:** `Authorization: Bearer <token>`
- **Response (200):**
  ```json
  {
    "success": true,
    "user": {
      "id": 1,
      "name": "Prof. (Dr.) Rajendra Prasad Tiwari",
      "email": "admin@recrewa.ac.in",
      "role": "PRINCIPAL",
      "branch_id": null,
      "branch_name": null,
      "is_active": true
    }
  }
  ```

### `PUT /api/profile`
Updates the authenticated user's own profile (Name and/or Email).
- **Headers:** `Authorization: Bearer <token>`
- **Validation:** Valid email format; email must not be taken by another user.
- **Body:**
  ```json
  {
    "name": "Updated Name",
    "email": "updated.email@recrewa.ac.in"
  }
  ```

### `PUT /api/profile/password`
Changes the authenticated user's login password.
- **Headers:** `Authorization: Bearer <token>`
- **Body:**
  ```json
  {
    "current_password": "OldPassword123",
    "new_password": "NewSecurePassword456"
  }
  ```
- **Security:** Verifies current password using bcrypt; updates password hash and increments `token_version` to invalidate existing sessions.

---

## 3. Principal Administration & HOD Management (Principal Only)

### `GET /api/principal/hods`
Lists all engineering branch HOD accounts and their assigned branches.
- **Headers:** `Authorization: Bearer <token>` (Must have `role: 'PRINCIPAL'`)
- **Response (200):**
  ```json
  {
    "success": true,
    "data": [
      {
        "branch": { "id": 1, "code": "CSE", "name": "Computer Science and Engineering" },
        "hod": {
          "id": 2,
          "name": "Dr. P. K. Jain",
          "email": "hod.cse@recrewa.ac.in",
          "role": "HOD",
          "branch_id": 1,
          "is_active": true,
          "must_change_password": false
        }
      }
    ]
  }
  ```

### `PUT /api/principal/hods/:id`
Updates an HOD's name, email, or branch assignment.
- **Headers:** `Authorization: Bearer <token>` (Principal only)
- **Body:**
  ```json
  {
    "name": "Dr. P. K. Jain",
    "email": "hod.cse@recrewa.ac.in",
    "branch_id": 1
  }
  ```
- **Behavior:** Branch reassignment immediately updates the HOD's posting and enforces new notice publishing permissions.

### `POST /api/principal/hods/:id/reset-password`
Resets an HOD's password with a temporary password.
- **Headers:** `Authorization: Bearer <token>` (Principal only)
- **Body (Optional):**
  ```json
  {
    "temporary_password": "CustomTempPassword123",
    "must_change_password": true
  }
  ```
- **Behavior:** If no password is provided, a cryptographically secure 10-character password is generated. Invalids existing HOD tokens and flags `must_change_password = 1`.

### `PATCH /api/principal/hods/:id/status`
Activates or deactivates an HOD account.
- **Headers:** `Authorization: Bearer <token>` (Principal only)
- **Body:**
  ```json
  {
    "is_active": false
  }
  ```
- **Behavior:** Deactivated HOD accounts cannot log in or publish notices.

---

## 4. Notices & BasePic Attachments

### `POST /api/notices/validate-attachment`
Validates a BasePic HTTPS attachment URL (`image` or `pdf`) and detects whether it is a direct file URL or an HTML sharing page, plus inline PDF embeddability.
- **Headers:** `Authorization: Bearer <token>` (Principal or HOD)
- **Body:**
  ```json
  {
    "attachmentType": "image",
    "attachmentUrl": "https://basepic.com/.../notice.jpg",
    "attachmentName": "Exam Notice.jpg"
  }
  ```

### `GET /api/notices`
Retrieves notices.
- **Query Parameters:**
  - `branch`: Filter by branch ID or `COLLEGE_WIDE`
  - `category`: Filter by category
  - `search`: Full text search
- **Behavior:**
  - Public unauthenticated requests receive only `PUBLISHED` notices.
  - Authenticated HODs see only their assigned branch's notices.
  - Principal sees all notices across all branches.

### `POST /api/notices`
Creates a new notice (`application/json`) with optional BasePic attachment metadata (no binary/Base64 files stored in MongoDB or on the server).
- **Headers:** `Authorization: Bearer <token>`
- **Fields:**
  - `title`: Notice subject
  - `description`: Body text
  - `branch_id`: Target branch (Principal can specify null for college-wide, HOD locked to their branch)
  - `category`: Academic, Examination, Administration, Placement, Hostel, Scholarship, Event, General
  - `visibility_scope`: `COLLEGE_WIDE` or `BRANCH_SPECIFIC`
  - `attachmentType`: `none`, `image`, or `pdf`
  - `attachmentUrl`: Valid HTTPS BasePic URL (required when `attachmentType` is `image` or `pdf`)
  - `attachmentName`: Optional display filename (`attachmentProvider` is automatically set to `"basepic"`)

### `PUT /api/notices/:id`
Updates an existing notice, including adding, replacing, or removing its BasePic attachment reference.
- **Permissions:** Principal can update any notice; HOD can only update notices belonging to their assigned branch.

### `DELETE /api/notices/:id/attachment`
Removes only the attachment reference from MongoDB without deleting the externally hosted file on BasePic.
- **Permissions:** Principal or owning branch HOD.

### `DELETE /api/notices/:id`
Deletes a notice from MongoDB.
- **Permissions:** Principal can delete any notice; HOD can only delete their branch's notices.

---

## 5. Metadata & System

### `GET /api/branches`
Lists the 5 approved engineering departments (CSE, EC, EE, CE, ME).

### `GET /api/categories`
Lists official notice categories.

### `GET /api/health`
System health check endpoint for Cloud Run / AWS EC2 load balancer probes.
