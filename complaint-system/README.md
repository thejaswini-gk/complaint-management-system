# AI-Powered Post-Sales Complaint Management System

A Salesforce Agentforce–style complaint management system using Node.js, MongoDB, and OpenAI GPT-4o-mini.

---

## 🏗️ Project Structure

```
complaint-system/
├── backend/
│   ├── controllers/
│   │   └── caseController.js     # Request handlers
│   ├── models/
│   │   └── Case.js               # Mongoose schema
│   ├── routes/
│   │   └── caseRoutes.js         # Express routes
│   ├── services/
│   │   ├── aiService.js          # OpenAI integration
│   │   └── emailService.js       # Gmail IMAP listener
│   ├── server.js                 # Express app entry point
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── index.html                # Customer complaint form
    └── dashboard.html            # Agent dashboard
```

---

## ⚙️ Setup Instructions

### 1. Install dependencies

```bash
cd backend
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/complaint-system
OPENAI_API_KEY=sk-your-key-here
EMAIL=your-gmail@gmail.com
EMAIL_PASS=your-gmail-app-password
```

> **Gmail App Password**: Go to Google Account → Security → 2-Step Verification → App Passwords. Generate a password for "Mail".

### 3. Start MongoDB

```bash
# macOS (Homebrew)
brew services start mongodb-community

# Ubuntu/Debian
sudo systemctl start mongod

# Or use MongoDB Atlas (cloud) — update MONGO_URI accordingly
```

### 4. Run the application

```bash
npm run dev
```

**Application URLs:**
- Customer form: http://localhost:5000
- Agent dashboard: http://localhost:5000/dashboard

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/cases` | Submit a new complaint (form) |
| GET | `/api/cases` | Fetch all cases (with optional filters) |
| GET | `/api/cases/stats` | Get aggregate statistics |
| GET | `/api/cases/:id` | Fetch a single case |
| GET | `/api/health` | Health check |

### Query parameters for GET /api/cases:
- `?severity=Critical`
- `?priority=High`
- `?source=email`
- `?category=Delivery`

---

## 🤖 AI Fields Generated Per Case

| Field | Values |
|-------|--------|
| category | Delivery / Product Issue / Refund / Service / Other |
| priority | Low / Medium / High |
| summary | Max 2-line summary |
| reply | Professional email draft reply |
| solution | Actionable recommendation |
| severity | Normal / Critical |

---

## 📧 Email Integration

The system polls your Gmail inbox every **60 seconds** via IMAP.

- Only **UNSEEN** emails are processed
- Emails are **marked as seen** after processing
- **Duplicate prevention** via `Message-ID` header
- Email body is treated as the complaint text
- Subject line is stored as the "product" field

---

## 🛠️ Tech Stack

- **Backend**: Node.js + Express.js
- **Database**: MongoDB + Mongoose
- **AI**: OpenAI GPT-4o-mini
- **Email**: `imap` + `mailparser`
- **Frontend**: Vanilla HTML/CSS/JS
