# BriefReady — From Vague Requests to Verified Project Scope

**Category:** AI-Powered Requirements Intelligence & Scope Assurance  
**Hackathon:** We Code Coders | **Team:** The Fantastic Four (Piyush Kandhari, James Lijo, Sahil Mirchandani, Zaid Mulla)

> BriefReady does not simply summarize what the client said. It shows **what was actually said**, **what remains unclear**, **what is missing**, **what is inferred**, and **what needs approval before development begins.**

---

## Core Architecture

```
React + TypeScript + Vite + Tailwind CSS Frontend (Port 5173)
        │  REST / JWT (Never exposes AI API keys)
        ▼
FastAPI + Pydantic + SQLAlchemy Backend (Port 8000)
        ├── AI Extraction Engine (Google Gemini API + deterministic local fallback)
        ├── Evidence Validation Engine (verbatim quote & char-offset verification)
        ├── Rule Engine (ambiguity & contradiction detection)
        ├── Reconciliation Engine (live answers → diff → new version)
        ├── Scope Change Engine (baseline comparison + suggested impacts)
        ├── Readiness Engine (weighted score + critical blocker override)
        ├── Brief Engine (22-section assumption-safe brief + checklist)
        └── Export Engine (PDF, DOCX, Markdown, JSON, Print)
        │
        ▼
PostgreSQL (Production) / SQLite (Local Development Fallback)
```

---

## Quick Start (Local Development)

### 1. Backend (FastAPI + Python 3.10+)
```powershell
cd backend
pip install -r requirements.txt
copy .env.example .env   # Optional: add GEMINI_API_KEY
python -m uvicorn app.main:app --reload --port 8000
```

- Interactive API docs: `http://localhost:8000/docs`
- SQLite DB (`briefready.db`) is auto-created and seeded with the flagship demo project on startup.

### 2. Frontend (React + Vite + TypeScript)
```powershell
cd frontend
npm install
npm run dev
```

- App URL: `http://localhost:5173`

### Or launch both on Windows:
```powershell
.\start.ps1
```

---

## Hackathon Demo Walkthrough (2 Minutes)

1. Open `http://localhost:5173` — interact with the live hero preview by clicking Confirmed / Unclear / Missing items.
2. Click **Explore the Demo** — signs straight into the preloaded workspace (`Modern E-Commerce Website for a Clothing Brand`).
3. Inspect the **3-column Requirement Intelligence Workspace**:
   - Click `REQ-003` (*Shopping Cart Functionality*) → highlights `"add items to cart"` verbatim in the WhatsApp message.
   - Click `REQ-010` (*Expected Launch Window*) → spotlights `"launch as soon as possible"` + Critical Blocker flag.
   - Click `REQ-013` (*Payment Provider*) → proves no supporting quote exists in the source text.
4. Open **Clarification Center** — toggle **Client-Friendly Mode**, answer Payment Provider (`Razorpay`) & Launch Date (`6 weeks`), save/approve, and click **Run Live Reconciliation**.
5. Watch the **Before/After Diff** and readiness score improve while original source evidence remains preserved and version bumps to `v2`.
6. Open **Scope Changes** — paste a late client request (e.g., mobile app + WhatsApp notifications) and review suggested impacts.
7. Open **Project Brief** — edit any section (auto-saves), check off deliverables, and export **PDF / DOCX / Markdown / JSON**.

---

## Gemini API Configuration (Optional)

BriefReady works immediately **without** an API key using its local deterministic intelligence engine.  
To enable **real Google Gemini API** extraction on the backend (verified live with `gemini-3.5-flash-lite` and automatic failover to `gemini-3.8-flash` on transient `503` spikes):

1. Copy `backend/.env.example` to `backend/.env` (already excluded by `.gitignore`).
2. Set `GEMINI_API_KEY=YOUR_API_KEY_HERE` and `GEMINI_MODEL=gemini-3.5-flash-lite` in `backend/.env`.
3. Restart the FastAPI server (`python -m uvicorn app.main:app --reload --port 8000`).
4. Toggle **External AI Processing Consent** on the **New Analysis** page.

API keys are read exclusively server-side, redacted from error logs, and never sent to or stored in the browser.

---

## Running Tests

```powershell
cd backend
python -m pytest -v
```

---

## Deployment

- **Frontend:** Vercel (`frontend/`, build command `npm run build`, output `dist`, configure API proxy or `VITE_API_URL`)
- **Backend:** Render / Railway / Fly.io (`backend/`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, set `DATABASE_URL` to PostgreSQL, `SECRET_KEY`, `GEMINI_API_KEY`, and `CORS_ORIGINS`)
- **Docker Compose:** `docker compose up --build`

---

## Responsible AI & Known Limitations

- Readiness thresholds (`0–49`, `50–79`, `80–99`, `100`) are proposed product indicators, **not** industry standards or client sign-off.
- Scope-change timeline/cost/complexity impacts are labeled as **suggestions** and should be confirmed by the delivery team.
- In-memory rate limiting is single-process; configure Redis if deploying multiple backend workers.
