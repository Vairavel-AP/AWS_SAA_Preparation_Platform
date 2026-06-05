# 🚀 Complete Setup Guide — AWS SAA-C03 Prep Platform

## Prerequisites

Make sure you have these installed:

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 18+ | `node --version` |
| npm | 9+ | `npm --version` |
| Docker | 24+ | `docker --version` |
| Git | any | `git --version` |

---

## Step 1 — Start Databases with Docker

This is the easiest way. One command starts PostgreSQL, MongoDB, and Redis:

```bash
docker-compose up -d
```

Verify all 3 are running:
```bash
docker ps
```

You should see:
- `awsprep-postgres` → port 5432
- `awsprep-mongo` → port 27017
- `awsprep-redis` → port 6379
- `awsprep-mongo-express` → port 8081 (optional web UI for MongoDB)

> **MongoDB Web UI**: Open http://localhost:8081 (login: admin / admin123)

---

## Step 2 — Get Your Anthropic API Key

1. Go to https://console.anthropic.com
2. Sign in or create an account
3. Click **API Keys** → **Create Key**
4. Copy the key (starts with `sk-ant-...`)

---

## Step 3 — Configure the Backend

```bash
cd backend
cp .env.example .env
```

Open `backend/.env` and fill in:

```env
# These match the docker-compose defaults — no change needed if using Docker
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=awsprep
POSTGRES_USER=postgres
POSTGRES_PASSWORD=awsprep123        # matches docker-compose.yml

MONGODB_URI=mongodb://localhost:27017/awsprep

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=                     # leave blank (no password in docker setup)

# ⚠️ CHANGE THESE — use any long random string
JWT_SECRET=change_this_to_a_long_random_secret_key_123456
JWT_REFRESH_SECRET=change_this_to_another_long_random_secret_789

# ⚠️ REQUIRED — paste your Anthropic API key here
ANTHROPIC_API_KEY=sk-ant-your-key-here

FRONTEND_URL=http://localhost:5173
```

---

## Step 4 — Install & Start the Backend

```bash
cd backend
npm install
npm run dev
```

You should see:
```
✅ PostgreSQL connected
✅ MongoDB connected
✅ Redis connected
🚀 Server running on http://localhost:5000
```

---

## Step 5 — Import Questions into MongoDB

Copy your data files into the `data/` folder:

```bash
mkdir -p data

# Copy your files here:
cp /path/to/AWS_Certified_Solutions_Architect_Associate_SAA-C03.pdf data/
cp /path/to/AWS_SAA-03_Solution.txt data/
```

Extract text from the PDF (requires `poppler-utils`):

```bash
# Install poppler if needed:
# macOS:   brew install poppler
# Ubuntu:  sudo apt install poppler-utils
# Windows: choco install poppler

pdftotext data/AWS_Certified_Solutions_Architect_Associate_SAA-C03.pdf data/questions.txt
```

Then run the parser:

```bash
cd scripts
npm install
node parse-questions.js
```

Expected output:
```
✅ Connected to MongoDB
📖 Parsing answer file...
   Found answers for 658 questions
📖 Parsing PDF text...
   Found 438 questions in PDF
✅ Import complete!
   Inserted: 658
   Total in DB: 658
```

---

## Step 6 — Configure & Start the Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Step 7 — Create Your Account

1. Open http://localhost:5173
2. Click **Create one** to register
3. Enter your name, email, and password
4. You're in!

---

## Project Structure Summary

```
aws-prep-platform/
│
├── backend/                    ← Node.js + Express API
│   ├── src/
│   │   ├── config/             ← DB connection files
│   │   ├── controllers/        ← Route logic
│   │   ├── middleware/         ← Auth, error handling
│   │   ├── models/             ← Mongoose + Sequelize schemas
│   │   ├── routes/             ← API endpoints
│   │   └── services/           ← AI/Claude service
│   ├── .env.example            ← Copy to .env and fill in
│   └── package.json
│
├── frontend/                   ← React 18 + Vite + Tailwind
│   ├── src/
│   │   ├── pages/              ← Login, Dashboard, Practice, Exam, Results
│   │   ├── components/         ← Reusable UI components
│   │   ├── store/              ← Zustand auth state
│   │   └── services/           ← Axios API client
│   └── package.json
│
├── scripts/                    ← Data import tools
│   └── parse-questions.js      ← Parses PDF + TXT → MongoDB
│
├── docker-compose.yml          ← Postgres + MongoDB + Redis
└── SETUP.md                    ← This file
```

---

## API Endpoints Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh token |
| GET | `/api/auth/me` | Get current user |

### Questions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/questions` | List questions (paginated, filterable) |
| GET | `/api/questions/:id` | Get single question |
| GET | `/api/questions/topics` | Get all topics + counts |
| GET | `/api/questions/stats` | Total counts by topic/difficulty |

### Practice Mode
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/practice/start` | Start practice session |
| POST | `/api/practice/answer` | Submit one answer, get feedback |
| POST | `/api/practice/complete` | End session |

### Exam Mode
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/exam/start` | Start 65-question exam |
| POST | `/api/exam/submit` | Submit all answers |
| POST | `/api/exam/flag` | Flag/unflag a question |
| GET | `/api/exam/result/:id` | Get exam results |
| GET | `/api/exam/history` | Past exams |

### AI
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/ai/explain/:questionNumber` | Get Claude AI explanation |

### Progress
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/progress/overview` | Overall stats + exam history |
| GET | `/api/progress/topics` | Per-topic accuracy |
| GET | `/api/progress/weak-topics` | Bottom 5 topics |

### Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/reports` | Report a question |
| GET | `/api/reports/my` | My submitted reports |

---

## Troubleshooting

**"Cannot connect to MongoDB"**
```bash
docker ps  # check mongo is running
docker logs awsprep-mongo
```

**"Anthropic API error"**
- Check your API key in `backend/.env`
- Ensure you have credits at https://console.anthropic.com

**"pdftotext not found"**
- macOS: `brew install poppler`
- Ubuntu: `sudo apt-get install poppler-utils`

**Port conflicts**
- Change ports in `docker-compose.yml` and update `backend/.env` accordingly

---

## Production Deployment Notes

For production, also set:
```env
NODE_ENV=production
JWT_SECRET=<64-char random string>
JWT_REFRESH_SECRET=<64-char random string>
FRONTEND_URL=https://yourdomain.com
```

Generate secure secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
