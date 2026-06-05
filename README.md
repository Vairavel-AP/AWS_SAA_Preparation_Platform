# AWS SAA-C03 Exam Prep Platform

A full-stack GenAI-powered exam preparation platform for the AWS Solutions Architect Associate exam.

## Features
- **Practice Mode** — answer questions one by one, get instant AI-generated explanations
- **Exam Mode** — 65 random questions, 130-minute timer, flag questions, report errors
- **Dashboard** — progress tracking, weak topic analysis, score history
- **AI Explanations** — Claude-powered deep explanations cached in MongoDB
- **Question Bank** — 684 questions with answers, parsed from your PDF + TXT files

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + TailwindCSS + Zustand |
| Backend | Node.js + Express |
| Primary DB | PostgreSQL (users, sessions, progress, flags) |
| Question DB | MongoDB (questions, answers, AI explanations) |
| Cache | Redis (AI explanation cache) |
| AI | Anthropic Claude API |
| Auth | JWT + bcrypt |

## Project Structure

```
aws-prep-platform/
├── backend/
│   ├── src/
│   │   ├── config/          # DB connections, env config
│   │   ├── controllers/     # Route handlers
│   │   ├── middleware/      # Auth, error handling
│   │   ├── models/          # Mongoose + Sequelize models
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Business logic, AI service
│   │   └── utils/           # Helpers, parsers
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   │   ├── exam/        # Exam mode components
│   │   │   ├── practice/    # Practice mode components
│   │   │   ├── dashboard/   # Dashboard widgets
│   │   │   └── shared/      # Buttons, modals, etc.
│   │   ├── pages/           # Route-level pages
│   │   ├── hooks/           # Custom React hooks
│   │   ├── services/        # API calls
│   │   ├── store/           # Zustand state stores
│   │   └── utils/           # Helpers
│   └── package.json
└── scripts/
    ├── parse-questions.js   # Parse PDF + TXT into MongoDB
    └── seed-db.js           # Seed initial data
```

## Quick Start

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 15+
- MongoDB 6+
- Redis 7+
- Anthropic API key

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
# Fill in your .env values (see Configuration section below)
npm install
npm run db:migrate    # Run PostgreSQL migrations
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 4. Import Questions
```bash
cd scripts
node parse-questions.js   # Parses your PDF + TXT into MongoDB
```

## Configuration

See `backend/.env.example` for all required environment variables.
