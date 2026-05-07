# TaskFlow — Team Task Manager

## Tech Stack
- Node.js + Express.js
- PostgreSQL
- JWT + bcrypt
- Deployed on Railway

---

## Project Structure

```
taskflow/
├── server.js
├── railway.toml
├── package.json
├── .env.example
├── db/
│   └── index.js          # PostgreSQL pool + auto-creates tables
├── middleware/
│   └── auth.js           # JWT authentication + role check
└── routes/
    ├── auth.js           # Signup, Login
    ├── projects.js       # Project & team management
    ├── tasks.js          # Task creation, assignment, status tracking
    └── users.js          # Team member management
```

---

## REST API

### Authentication
| Method | Endpoint | Access | Body |
|--------|----------|--------|------|
| POST | /api/auth/signup | Public | name, email, password, role |
| POST | /api/auth/login | Public | email, password |

### Projects & Team Management
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /api/projects | Auth | List projects |
| POST | /api/projects | Admin | Create project + assign members |
| PUT | /api/projects/:id | Admin | Update project / members |
| DELETE | /api/projects/:id | Admin | Delete project |

### Tasks
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /api/tasks | Auth | My tasks (admin sees all) |
| GET | /api/tasks/project/:id | Auth | Tasks for a project |
| POST | /api/tasks | Auth | Create & assign task |
| PATCH | /api/tasks/:id/status | Assignee/Admin | Update status |
| PUT | /api/tasks/:id | Admin | Full task update |
| DELETE | /api/tasks/:id | Admin | Delete task |

### Team Members
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /api/users | Auth | List all users |
| PATCH | /api/users/:id/role | Admin | Change member role |
| DELETE | /api/users/:id | Admin | Remove member |

---

## Dashboard Data (GET /api/tasks)

The tasks endpoint returns `is_overdue` flag and full status on every task. Your frontend dashboard can use this to show:
- Total tasks
- Tasks by status (todo / progress / done)
- Overdue tasks (where `is_overdue = true`)

---

## Role-Based Access

| Action | Member | Admin |
|--------|--------|-------|
| Signup / Login | ✅ | ✅ |
| View own tasks | ✅ | ✅ |
| View all tasks | ❌ | ✅ |
| Create tasks | ✅ | ✅ |
| Update own task status | ✅ | ✅ |
| Create / edit projects | ❌ | ✅ |
| Manage team members | ❌ | ✅ |

---

## Local Setup

```bash
npm install
cp .env.example .env
# Fill in DATABASE_URL and JWT_SECRET

npm run dev
```

---

## Deploy on Railway

1. Push code to GitHub
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add PostgreSQL plugin (Railway auto-sets `DATABASE_URL`)
4. In Variables tab, add:
   - `JWT_SECRET` = any long random string
   - `NODE_ENV` = production
   - `FRONTEND_URL` = your Railway app URL
5. Railway deploys automatically on every push to `main`
