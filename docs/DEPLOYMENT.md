# Deployment & Environment Configuration Guide

## 1. Prerequisites
- Node.js 18+ (tested on Node 20 & 24)
- npm 9+
- SQLite (included with zero-config) or PostgreSQL / Supabase for production

## 2. Environment Variables (.env)
Copy `.env.example` to `.env`:

```env
# Database (Zero-config local SQLite or PostgreSQL connection string)
DATABASE_URL="file:./dev.db"

# Admin Authentication Secret (used to protect /admin)
ADMIN_PASSWORD="vertex-admin-gdna"
PROCTOR_SECRET="vertex-gdna-super-secret-hmac-key-2026"

# Google Gemini API Key (Official Google Gen AI SDK @google/genai)
GEMINI_API_KEY="your_gemini_api_key_here"

# Groq Cloud AI API Key (High-speed fallback)
GROQ_API_KEY="your_groq_api_key_here"
GROQ_MODEL="openai/gpt-oss-120b"

# Supabase (Optional Production PostgreSQL & Realtime Storage)
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your_supabase_anon_key"
SUPABASE_SERVICE_ROLE_KEY="your_supabase_service_role_key"

# Firebase Client Configuration (Optional)
NEXT_PUBLIC_FIREBASE_API_KEY="your_firebase_api_key"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="your_firebase_auth_domain"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="your_firebase_project_id"
```

## 3. Local Development Steps
```bash
# 1. Install dependencies
npm install

# 2. Push database schema to local SQLite
npx prisma db push

# 3. Seed demo room and modules
npx tsx scripts/seed_proctor.ts

# 4. Start Next.js development server
npm run dev
```

Visit:
- Student Dashboard: `http://localhost:3000/dashboard`
- Join Room: `http://localhost:3000/room/join` (Code: `VTX-94A`)
- Admin Control Center: `http://localhost:3000/admin` (Password: `vertex-admin-gdna`)
- Proctored Player: `http://localhost:3000/learn/vtx-mod-01`
