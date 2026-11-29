# CredBridge

CredBridge is a working local hackathon prototype for a consent-first, cash-flow-based micro-loan concept. It includes an interactive borrower dashboard, lender desk, profile create/read/update/delete, transaction simulator, simulated agent negotiation, and a floating Gemini assistant with English, Tamil, and Hindi text and speech.

## Run the application

On Windows, double-click **`run.bat`**. Python 3 is required. The dashboard and profile CRUD work locally with simulated data and no package installs. To enable Gemini chat and natural voice, set `GEMINI_API_KEY` in the environment before starting the app. In PowerShell, run `$env:GEMINI_API_KEY="your-key"` and then `.
un.bat` in the same window. Obtain a key from Google AI Studio. The key stays on the server and is never sent to the browser. Without a key, the assistant reports that Gemini is not configured; it does not pretend to generate an answer or voice. The app opens at ((https://credbridge-current.vercel.app/)). Keep the terminal window open while using it and press Ctrl+C to stop the server.

You can also run `python server.py` from this folder, then open `(https://credbridge-current.vercel.app/)` in your browser. The server listens on your computer only (`127.0.0.1`).

## Demo walkthrough

1. Start on **Borrower profile** and review the fictional Cred Score, score factors, 90-day seeded transaction history, and cash-flow chart.
2. Change **Last 7 / 30 / 90 days** to query and redraw the simulated history for that period. Open **How is this calculated?** to inspect the score factors.
3. Select **Add a transaction**, choose money in or out, enter a description and amount, and save. SQLite stores the entry; the app recalculates the score, factors, cash flow, and lender profile. The **View all** ledger supports search, type filters, and pagination.
4. Open **Ask CredBridge** from the floating assistant. Choose English, Hindi, or Tamil, then ask a question or select **Explain my profile**. Answers use the current simulated ledger and score factors. Use **Listen** on an assistant reply for Gemini speech in the selected language. Gemini configuration is required for chat and audio.
5. Select **Ask agents to negotiate** to run the cash-flow, risk, and offer comparison sequence. The API derives a safe instalment from the last 30 days and saves the resulting fictional terms. Open each offer to see the full terms, then select or decline it in the demo; your choice persists after a refresh.
6. Open **Lender desk** to filter the fictional businesses, inspect profiles, and add, edit, or delete profile records. The active Rishe demo remains protected and linked to the simulated transaction ledger; other profiles are sample queue records, not separate financial accounts.
7. The notification button shows saved app activity. Select **Reset demo** to restore the seeded history and original offers.

## What is included

- `server.py`: standard-library HTTP server, JSON API, and SQLite persistence.
- `index.html`, `styles.css`, `app.css`, `app.js`: responsive browser app.
- `run.bat`: Windows launcher.
- `trustnet.sqlite3`: created on first run; stores this local demo’s transactions and state and is excluded from Git.

The API provides `/api/health`, `/api/state`, `/api/transactions`, `/api/profiles` (GET/POST/PUT/DELETE), `/api/chat`, `/api/speech`, `/api/negotiate`, `/api/offer-action`, and `/api/reset`. All sample profiles, activity, scores, lenders, rates, and terms are fictional. Nothing connects to UPI, a bank, a credit bureau, or a lender; selecting an offer records only a local demo choice. CredBridge is not a real lending or credit decision and must not be used to offer or underwrite real credit.
