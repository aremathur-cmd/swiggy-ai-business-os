# Swiggy AI Business OS — Capstone Prototype

**Independent educational prototype, not affiliated with or connected to Swiggy.**

## What's implemented
- Responsive React/Vite app with switchable **Restaurant Partner** and **Internal Operations** portals.
- Functional navigation and demo data views for orders, sales, support, menu recommendations, marketing and finance.
- Interactive rule-based chat with order lookup, sales insights, menu recommendations and support guidance.
- Local draft support tickets, sample marketing briefs (copy JSON), and local verification review/escalation states.
- Importable n8n **partner intake validation starter** workflow in `n8n/partner-verification-starter.json`.

## Run locally
```bash
npm install
npm run dev
```
Open the URL printed by Vite. Build with `npm run build`.

## Integration roadmap (NOT implemented)
1. Add authentication, role-based authorization, tenant isolation and a production database.
2. Build a secure backend API; never place ElevenLabs, LLM, Slack or n8n secrets in client code.
3. Connect the partner onboarding form to the n8n intake webhook; implement *authorized* FSSAI, business registration and address checks. Keep human approval for suspicious/uncertain cases.
4. Store verification events in Google Sheets (or preferably a transactional DB) and alert Slack only for flagged cases.
5. Connect ElevenLabs chat and approved order/refund APIs; enforce refund policy and explicit authorization.
6. Schedule weekly AI ad briefs with GPT/Gemini and approval before publication.
7. Connect authorized finance exports to Coefficient, define city/order/cancellation/payout metrics and refresh schedules.
8. Add audit logs, retry handling, API validation, privacy controls, tests, and deploy on Vercel.

## Sample JSON contracts
Partner intake:
```json
{"partner_id":"SP-1024","business_name":"Urban Tadka Kitchen","city":"Delhi NCR","fssai_number":"EXAMPLE-ONLY","address":"Sample address"}
```
Agent handoff (only after external checks are implemented):
```json
{"partner_id":"SP-1024","classification":"Limited Info","confidence_score":null,"evidence":[],"needs_human_review":true,"checked_at":"2026-11-21T00:00:00Z"}
```

## Deployment
Push this directory to a GitHub repository. Import it in Vercel as a **Vite** project; build command `npm run build`, output directory `dist`. Configure secrets only on a server/backend, not in public frontend variables.

## Limitations
All figures and statuses are illustrative. Chat is rule-based, not a live GPT/ElevenLabs integration. Verification scores are fake sample values, not official compliance checks. The n8n starter validates required intake fields only; it does not verify business credentials, write Sheets, or send Slack alerts yet.
