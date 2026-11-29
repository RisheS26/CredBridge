"""Local CredBridge hackathon demo API. Uses fictional data and SQLite only."""
from __future__ import annotations

import json
import os
import base64
import struct
import sqlite3
import sys
import threading
import webbrowser
from datetime import datetime, timezone, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parent
DB = ROOT / "trustnet.sqlite3"
PORT = 8000
SEED_SCORE = 742
SEED_INCOME = 84250
SEED_EXPENSE = 56780
SEED_FACTORS = [228, 194, 176, 144]
SEED_TRANSACTIONS = [
    {"description": "Fresh produce market", "detail": "UPI · Customer payment", "date": "Today, 10:42 AM", "kind": "in", "amount": 1850, "icon": "🥬", "tone": "tomato"},
    {"description": "Wholesale groceries", "detail": "UPI · Stock purchase", "date": "Today, 9:18 AM", "kind": "out", "amount": 2400, "icon": "🏪", "tone": "blue"},
    {"description": "Morning sales · 14 payments", "detail": "UPI · Customer payments", "date": "Today, 8:05 AM", "kind": "in", "amount": 3260, "icon": "🛺", "tone": "yellow"},
]
SEED_OFFERS = [
    {"name": "Demo Bank A", "mark": "A", "kind": "Best fit", "amount": 20000, "rate": "1.6%", "fee": 180, "emi": 2380, "tenure": "9 months", "best": True},
    {"name": "Demo Bank B", "mark": "B", "kind": "Flexible", "amount": 18000, "rate": "1.8%", "fee": 150, "emi": 2210, "tenure": "9 months", "best": False},
    {"name": "Demo Bank C", "mark": "C", "kind": "Quick access", "amount": 15000, "rate": "2.1%", "fee": 99, "emi": 1985, "tenure": "8 months", "best": False},
]
SEED_PROFILES = [
    {"id":"rishe","name":"Rishe’s Corner Shop","segment":"Kirana shop","months":18,"score":742,"surplus":27470,"emi":3200,"risk":"Low · steady","note":"Consistent customer receipts and regular stock purchases in the simulated 90-day history."},
    {"id":"anil","name":"Anil’s Fresh Cart","segment":"Produce vendor","months":11,"score":681,"surplus":19250,"emi":2150,"risk":"Moderate","note":"Regular market-day sales with some week-to-week variation in the simulated history."},
    {"id":"priya","name":"Priya’s Auto Service","segment":"Local transport","months":26,"score":713,"surplus":24900,"emi":2850,"risk":"Low · steady","note":"Frequent service receipts and recurring operating costs in the simulated history."},
    {"id":"mohan","name":"Mohan’s Tea Stall","segment":"Food vendor","months":8,"score":628,"surplus":14800,"emi":1400,"risk":"Moderate","note":"A shorter transaction history with steady daily receipts in this fictional profile."},
]
GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"


def connect():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def insert_demo_history(db):
    """Seed a reproducible 90-day transaction history with known 30-day totals."""
    now = datetime.now(timezone.utc)
    rows = []
    for month_offset in (60, 30):
        period_income = SEED_INCOME
        period_expense = SEED_EXPENSE
        for i in range(27):
            day = month_offset + 1 + i
            amount = period_income // 27 + (1 if i < period_income % 27 else 0)
            rows.append((f"Customer sales · day {i+1}", "UPI · Simulated customer payment", "in", amount, (now - timedelta(days=day, hours=(i % 9))).isoformat()))
        for i in range(20):
            day = month_offset + 1 + i
            amount = period_expense // 20 + (1 if i < period_expense % 20 else 0)
            rows.append((f"Stock & supplies · day {i+1}", "UPI · Simulated business expense", "out", amount, (now - timedelta(days=day, hours=(i % 9))).isoformat()))
    # Fill the rest of this 30-day window so the monthly totals match the dashboard.
    rows.extend([
        ("Fresh produce market", "UPI · Customer payment", "in", 1850, (now - timedelta(minutes=38)).isoformat()),
        ("Wholesale groceries", "UPI · Stock purchase", "out", 2400, (now - timedelta(minutes=92)).isoformat()),
        ("Morning sales · 14 payments", "UPI · Customer payments", "in", 3260, (now - timedelta(minutes=165)).isoformat()),
    ])
    remaining_income = SEED_INCOME - 5110
    for i in range(27):
        amount = remaining_income // 27 + (1 if i < remaining_income % 27 else 0)
        rows.append((f"Customer sales · day {i+1}", "UPI · Simulated customer payment", "in", amount, (now - timedelta(days=i+1, hours=(i % 9))).isoformat()))
    remaining_expense = SEED_EXPENSE - 2400
    for i in range(20):
        amount = remaining_expense // 20 + (1 if i < remaining_expense % 20 else 0)
        rows.append((f"Stock & supplies · day {i+1}", "UPI · Simulated business expense", "out", amount, (now - timedelta(days=i+1, hours=(i % 9))).isoformat()))
    db.executemany("INSERT INTO transactions(description,detail,kind,amount,created_at) VALUES(?,?,?,?,?)", rows)


def init_db():
    with connect() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK(id=1), score INTEGER NOT NULL, income INTEGER NOT NULL, expense INTEGER NOT NULL, negotiated INTEGER NOT NULL DEFAULT 0, offers TEXT NOT NULL, updated_at TEXT NOT NULL, factors TEXT NOT NULL DEFAULT '[228,194,176,144]');
            CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, description TEXT NOT NULL, detail TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('in','out')), amount INTEGER NOT NULL, created_at TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS transactions_created_idx ON transactions(created_at);
            CREATE TABLE IF NOT EXISTS borrower_profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, segment TEXT NOT NULL, months INTEGER NOT NULL, score INTEGER NOT NULL, surplus INTEGER NOT NULL, emi INTEGER NOT NULL, risk TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
        """)
        if db.execute("SELECT COUNT(*) FROM borrower_profiles").fetchone()[0] == 0:
            stamp=now_iso()
            db.executemany("INSERT INTO borrower_profiles VALUES(?,?,?,?,?,?,?,?,?,?,?)", [(p["id"],p["name"],p["segment"],p["months"],p["score"],p["surplus"],p["emi"],p["risk"],p["note"],stamp,stamp) for p in SEED_PROFILES])
        if db.execute("SELECT 1 FROM profile WHERE id=1").fetchone() is None:
            db.execute("INSERT INTO profile(id,score,income,expense,negotiated,offers,updated_at,factors) VALUES (1,?,?,?,?,?,?,?)", (SEED_SCORE, SEED_INCOME, SEED_EXPENSE, 0, json.dumps(SEED_OFFERS), now_iso(), json.dumps(SEED_FACTORS)))
            insert_demo_history(db)


def build_state(db, days=30):
    profile = db.execute("SELECT * FROM profile WHERE id=1").fetchone()
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    txs = db.execute("SELECT * FROM transactions WHERE created_at>=? ORDER BY created_at DESC LIMIT 12", (cutoff,)).fetchall()
    totals = db.execute("SELECT kind,SUM(amount) AS amount FROM transactions WHERE created_at>=? GROUP BY kind", (cutoff,)).fetchall()
    amounts = {row["kind"]: row["amount"] or 0 for row in totals}
    monthly_cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    month_totals = db.execute("SELECT kind,SUM(amount) AS amount FROM transactions WHERE created_at>=? GROUP BY kind", (monthly_cutoff,)).fetchall()
    month_amounts = {row["kind"]: row["amount"] or 0 for row in month_totals}
    chart_rows = db.execute("SELECT substr(created_at,1,10) AS day,kind,SUM(amount) AS amount FROM transactions WHERE created_at>=? GROUP BY day,kind", (cutoff,)).fetchall()
    daily = {}
    for row in chart_rows:
        daily.setdefault(row["day"], {"in": 0, "out": 0})[row["kind"]] = row["amount"] or 0
    days_list = [(datetime.now(timezone.utc).date() - timedelta(days=i)).isoformat() for i in reversed(range(days))]
    chart = [{"date": day, **daily.get(day, {"in": 0, "out": 0})} for day in days_list]
    income, expense = amounts.get("in", 0), amounts.get("out", 0)
    surplus = profile["income"] - profile["expense"]
    return {
        "score": profile["score"], "income": income, "expense": expense,
        "surplus": income-expense, "monthlyIncome": month_amounts.get("in", 0), "monthlyExpense": month_amounts.get("out", 0),
        "safeEmi": max(0, min(3200, int((month_amounts.get("in", 0)-month_amounts.get("out", 0)) * .12))),
        "negotiated": bool(profile["negotiated"]), "offers": json.loads(profile["offers"]),
        "updatedAt": profile["updated_at"], "factors": json.loads(profile["factors"]), "transactions": [dict(row) for row in txs],
        "chart": chart, "days": days,
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {args[0]}")

    def send_json(self, value, status=200):
        body = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 16_384:
                raise ValueError("Request is too large")
            payload = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(payload, dict):
                raise ValueError("Send a JSON object")
            return payload
        except (ValueError, json.JSONDecodeError):
            raise ValueError("Send a valid JSON request")

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/health":
            return self.send_json({"ok": True, "mode": "simulated"})
        if path == "/api/state":
            try:
                days = int(urlparse(self.path).query.removeprefix("days=") or "30")
            except ValueError:
                days = 30
            if days not in (7, 30, 90):
                days = 30
            with connect() as db:
                return self.send_json(build_state(db, days))
        if path == "/api/transactions":
            with connect() as db:
                rows = db.execute("SELECT * FROM transactions ORDER BY created_at DESC").fetchall()
                return self.send_json({"transactions": [dict(row) for row in rows]})
        if path == "/api/profiles":
            with connect() as db:
                rows=db.execute("SELECT id,name,segment,months,score,surplus,emi,risk,note,created_at,updated_at FROM borrower_profiles ORDER BY created_at").fetchall()
                return self.send_json({"profiles":[dict(row) for row in rows]})
        if path == "/api/gemini-status":
            return self.send_json({"configured":bool(os.environ.get("GEMINI_API_KEY"))})
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            payload = self.read_json()
            if path == "/api/transactions":
                return self.create_transaction(payload)
            if path == "/api/profiles":
                return self.create_profile(payload)
            if path == "/api/chat":
                return self.chat(payload)
            if path == "/api/guide":
                return self.guide(payload)
            if path == "/api/speech":
                return self.speech(payload)
            if path == "/api/negotiate":
                return self.negotiate(payload)
            if path == "/api/offer-action":
                return self.offer_action(payload)
            if path == "/api/reset":
                return self.reset()
            return self.send_json({"error": "Route not found"}, 404)
        except ValueError as error:
            return self.send_json({"error": str(error)}, 400)

    def do_PUT(self):
        if urlparse(self.path).path.startswith("/api/profiles/"):
            try: return self.update_profile(urlparse(self.path).path.rsplit("/",1)[-1],self.read_json())
            except ValueError as error: return self.send_json({"error":str(error)},400)
        return self.send_json({"error":"Route not found"},404)

    def do_DELETE(self):
        if urlparse(self.path).path.startswith("/api/profiles/"):
            profile_id=urlparse(self.path).path.rsplit("/",1)[-1]
            if profile_id == "rishe": return self.send_json({"error":"The active demo profile cannot be deleted."},400)
            with connect() as db:
                cursor=db.execute("DELETE FROM borrower_profiles WHERE id=?",(profile_id,))
                if not cursor.rowcount:return self.send_json({"error":"Profile not found."},404)
            return self.send_json({"ok":True,"id":profile_id})
        return self.send_json({"error":"Route not found"},404)

    def create_profile(self,payload):
        try:
            name=str(payload.get("name","")).strip()[:80];segment=str(payload.get("segment","")).strip()[:60];months=int(payload.get("months",0))
        except (ValueError,TypeError): return self.send_json({"error":"Enter a valid name, business type, and months active."},400)
        if not name or not segment or not 1<=months<=600:return self.send_json({"error":"Name and business type are required; months active must be 1–600."},400)
        profile={"id":"p_"+__import__("uuid").uuid4().hex[:12],"name":name,"segment":segment,"months":months,"score":600,"surplus":0,"emi":0,"risk":"Not assessed","note":"New fictional profile. Add simulated transactions to review cash flow."}
        stamp=now_iso()
        with connect() as db: db.execute("INSERT INTO borrower_profiles VALUES(?,?,?,?,?,?,?,?,?,?,?)",(profile["id"],profile["name"],profile["segment"],profile["months"],profile["score"],profile["surplus"],profile["emi"],profile["risk"],profile["note"],stamp,stamp))
        return self.send_json({"profile":profile},201)

    def update_profile(self,profile_id,payload):
        try:
            name=str(payload.get("name","")).strip()[:80];segment=str(payload.get("segment","")).strip()[:60];months=int(payload.get("months",0))
        except (ValueError,TypeError): return self.send_json({"error":"Enter valid profile details."},400)
        if not name or not segment or not 1<=months<=600:return self.send_json({"error":"Name and business type are required; months active must be 1–600."},400)
        with connect() as db:
            cursor=db.execute("UPDATE borrower_profiles SET name=?,segment=?,months=?,updated_at=? WHERE id=?",(name,segment,months,now_iso(),profile_id))
            if not cursor.rowcount:return self.send_json({"error":"Profile not found."},404)
            row=db.execute("SELECT id,name,segment,months,score,surplus,emi,risk,note FROM borrower_profiles WHERE id=?",(profile_id,)).fetchone()
        return self.send_json({"profile":dict(row)})

    def gemini(self,model,body):
        key=os.environ.get("GEMINI_API_KEY","").strip()
        if not key: raise RuntimeError("Gemini is not configured. Set GEMINI_API_KEY on the computer running CredBridge, then restart the app.")
        request=Request(GEMINI_BASE.format(model),data=json.dumps(body).encode(),headers={"Content-Type":"application/json","x-goog-api-key":key},method="POST")
        try:
            with urlopen(request,timeout=35) as response:return json.loads(response.read())
        except HTTPError as error:
            details=error.read().decode("utf-8","replace")
            raise RuntimeError("Gemini request failed. Check the API key, network, and API quota.") from error
        except (URLError,TimeoutError) as error: raise RuntimeError("Gemini could not be reached. Check the internet connection and try again.") from error

    def chat(self,payload):
        message=str(payload.get("message","")).strip()
        language=payload.get("language","en")
        if language not in ("en","ta","hi"):return self.send_json({"error":"Choose English, Tamil, or Hindi."},400)
        if not message or len(message)>2000:return self.send_json({"error":"Enter a message of up to 2,000 characters."},400)
        with connect() as db:
            row=db.execute("SELECT score,income,expense,offers,factors FROM profile WHERE id=1").fetchone()
            profiles=[dict(p) for p in db.execute("SELECT name,segment,months,score,surplus,emi,risk FROM borrower_profiles ORDER BY created_at")]
        data={"score":row["score"],"income30":row["income"],"expense30":row["expense"],"surplus30":row["income"]-row["expense"],"safeEmi":max(0,min(3200,int((row["income"]-row["expense"])*.12))),"factors":json.loads(row["factors"]),"profiles":profiles}
        lang={"en":"English","ta":"Tamil","hi":"Hindi"}[language]
        prompt=f"You are CredBridge's helpful financial-literacy assistant. Reply in natural {lang} using correct native script (Tamil script for Tamil, Devanagari for Hindi). Keep it concise, accessible, and respectful. Explain only the simulated profile data provided; never claim creditworthiness, loan approval, UPI connection, or a real lending decision. Do not invent facts. Make clear all amounts and offers are illustrative. If the user asks something outside this simulation, say what you can help with. Current simulated context JSON: {json.dumps(data,ensure_ascii=False)}\nUser message: {message}"
        try:
            result=self.gemini("gemini-3.8-flash",{"contents":[{"role":"user","parts":[{"text":prompt}]}],"generationConfig":{"temperature":0.35,"maxOutputTokens":350}})
            answer="".join(p.get("text","") for p in result.get("candidates",[{}])[0].get("content",{}).get("parts",[]) if p.get("text"))
            if not answer:raise RuntimeError("The assistant returned no text. Please try again.")
            return self.send_json({"answer":answer,"language":language,"provider":"Gemini"})
        except RuntimeError as error:
            message=str(error)
            if "not configured" in message:
                message={"en":"Gemini is not configured. Set GEMINI_API_KEY on the computer running CredBridge, then restart the app.","ta":"ஜெமினி இன்னும் அமைக்கப்படவில்லை. CredBridge இயங்கும் கணினியில் GEMINI_API_KEY அமைத்து செயலியை மீண்டும் தொடங்கவும்.","hi":"Gemini अभी सेट नहीं है। CredBridge चलाने वाले कंप्यूटर पर GEMINI_API_KEY सेट करें और ऐप फिर से शुरू करें।"}[language]
            return self.send_json({"error":message},503)

    def guide(self, payload):
        """Answer a fixed, multilingual guide question from the local demo ledger."""
        topic = payload.get("topic")
        language = payload.get("language", "en")
        allowed_topics = {"profile", "cashflow", "score", "patterns", "large", "recurring", "improve", "offers"}
        if topic not in allowed_topics:
            return self.send_json({"error": "Choose one of the guide questions."}, 400)
        if language not in ("en", "ta", "hi"):
            return self.send_json({"error": "Choose English, Tamil, or Hindi."}, 400)

        with connect() as db:
            profile = db.execute("SELECT score,income,expense,offers,factors FROM profile WHERE id=1").fetchone()
            if profile is None:
                return self.send_json({"error": "The sample profile is not initialized."}, 503)
            cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
            totals = db.execute("SELECT kind,SUM(amount) AS amount FROM transactions WHERE created_at>=? GROUP BY kind", (cutoff,)).fetchall()
            rows30 = db.execute("SELECT description,kind,amount FROM transactions WHERE created_at>=? ORDER BY amount DESC", (cutoff,)).fetchall()
            rows90 = db.execute("SELECT description,kind,amount FROM transactions WHERE created_at>=? ORDER BY created_at DESC", ((datetime.now(timezone.utc) - timedelta(days=90)).isoformat(),)).fetchall()
        totals = {row["kind"]: row["amount"] or 0 for row in totals}
        income, expense = totals.get("in", 0), totals.get("out", 0)
        net = income - expense
        safe_emi = max(0, min(3200, int(net * .12)))
        factors = json.loads(profile["factors"])
        factor_names = {
            "en": ["income consistency", "repayment rhythm", "cash-flow buffer", "transaction activity"],
            "ta": ["வருமான ஒழுங்குத்தன்மை", "தவணை செலுத்தும் ஒழுங்கு", "பணப்புழக்க இருப்பு", "பரிவர்த்தனைச் செயல்பாடு"],
            "hi": ["आय की नियमितता", "किस्त चुकाने की नियमितता", "खर्च के बाद बची रकम", "लेन-देन गतिविधि"],
        }[language]
        strongest = factor_names[max(range(len(factor_names)), key=lambda i: factors[i])]
        weakest = factor_names[min(range(len(factor_names)), key=lambda i: factors[i])]
        counts = {}
        for row in rows90:
            description = " ".join(row["description"].casefold().split())
            counts[description] = counts.get(description, 0) + 1
        recurring = sorted(((name, count) for name, count in counts.items() if count > 1), key=lambda item: (-item[1], item[0]))[:3]
        repeated_count = sum(count > 1 for count in counts.values())
        high_value = [row for row in rows30 if row["amount"] >= 5000]
        largest = rows30[:3]
        offers = json.loads(profile["offers"])

        if language == "en":
            answers = {
                "profile": f"This is the fictional Rishe’s Corner Shop demo profile. CredScore: {profile['score']} out of 900. In the last 30 days, sample income was ₹{income:,}, expenses were ₹{expense:,}, and net cash flow was ₹{net:,}. This is not a real credit decision.",
                "cashflow": f"In the last 30 days, the sample ledger recorded ₹{income:,} in income and ₹{expense:,} in expenses, leaving ₹{net:,} net cash flow across {len(rows30)} entries.",
                "score": f"The sample CredScore is {profile['score']} out of 900. The strongest demo factor is {strongest}; {weakest} has the most room to improve. The score is fictional and must not be used for lending decisions.",
                "patterns": f"I found {repeated_count} descriptions that repeat in the 90-day sample ledger. There are {len(high_value)} entries of ₹5,000 or more in the last 30 days. These are simple demo rules, not fraud detection.",
                "large": "Largest sample entries in the last 30 days: " + ("; ".join(f"{row['description']} · ₹{row['amount']:,}" for row in largest) if largest else "no transactions yet.") + f" {len(high_value)} entries are ₹5,000 or more.",
                "recurring": "Repeated sample descriptions: " + ("; ".join(f"{name} ({count} entries)" for name, count in recurring) if recurring else "none found yet.") + ". Repeated wording does not prove a recurring payment.",
                "improve": f"For this fictional profile, keep recording income and expenses consistently, review repeated stock purchases, and compare planned instalments with the ₹{safe_emi:,} illustrative monthly limit. This is general demo guidance, not financial advice.",
                "offers": "Current illustrative offers: " + ("; ".join(f"{offer['name']}: ₹{offer['amount']:,}, {offer['rate']} monthly, estimated ₹{offer['emi']:,}/month" for offer in offers) if offers else "none fit the simulated repayment range.") + " These terms are fictional.",
            }
        elif language == "ta":
            answers = {
                "profile": f"இது கற்பனையான ரிஷே கடையின் மாதிரி சுயவிவரம். CredScore: 900-க்கு {profile['score']}. கடந்த 30 நாட்களில் வருமானம் ₹{income:,}, செலவு ₹{expense:,}, நிகரப் பணப்புழக்கம் ₹{net:,}. இது உண்மையான கடன் முடிவு அல்ல.",
                "cashflow": f"கடந்த 30 நாட்களில் மாதிரி பதிவேட்டில் வருமானம் ₹{income:,}, செலவு ₹{expense:,}; {len(rows30)} பதிவுகளின் நிகரப் பணப்புழக்கம் ₹{net:,}.",
                "score": f"மாதிரி CredScore 900-க்கு {profile['score']}. வலுவான மாதிரி காரணி {strongest}; {weakest} மேம்படுத்த அதிக வாய்ப்புள்ளது. இது கற்பனை மதிப்பெண்; கடன் முடிவுக்கு பயன்படுத்தக் கூடாது.",
                "patterns": f"90 நாள் மாதிரி பதிவேட்டில் {repeated_count} விளக்கங்கள் மீண்டும் வருகின்றன. கடந்த 30 நாட்களில் ₹5,000 அல்லது அதற்கு மேற்பட்ட பதிவுகள் {len(high_value)}. இது எளிய மாதிரி விதி; மோசடி கண்டறிதல் அல்ல.",
                "large": "கடந்த 30 நாட்களின் பெரிய மாதிரி பதிவுகள்: " + ("; ".join(f"{row['description']} · ₹{row['amount']:,}" for row in largest) if largest else "பதிவுகள் இல்லை.") + f" ₹5,000 அல்லது அதற்கு மேற்பட்டவை {len(high_value)}.",
                "recurring": "மீண்டும் வந்த மாதிரி விளக்கங்கள்: " + ("; ".join(f"{name} ({count} பதிவுகள்)" for name, count in recurring) if recurring else "இன்னும் இல்லை.") + ". ஒரே விளக்கம் இருப்பதால் அது தொடர்ச்சியான கட்டணம் என உறுதியாகாது.",
                "improve": f"இந்த கற்பனை சுயவிவரத்திற்கு, வருமானம் மற்றும் செலவுகளைத் தொடர்ந்து பதிவு செய்யவும்; மீண்டும் வரும் சரக்கு வாங்குதல்களைப் பார்வையிடவும்; தவணையை ₹{safe_emi:,} என்ற மாதிரி மாத வரம்புடன் ஒப்பிடவும். இது பொதுவான டெமோ விளக்கம்; நிதி ஆலோசனை அல்ல.",
                "offers": "தற்போதைய கற்பனைச் சலுகைகள்: " + ("; ".join(f"{offer['name']}: ₹{offer['amount']:,}, மாதத்திற்கு {offer['rate']}, தவணை சுமார் ₹{offer['emi']:,}" for offer in offers) if offers else "மாதிரி திருப்பிச் செலுத்தும் வரம்பிற்கு ஏற்றவை இல்லை.") + " இவை கற்பனை விதிமுறைகள்.",
            }
        else:
            answers = {
                "profile": f"यह काल्पनिक रिशे की दुकान का डेमो प्रोफ़ाइल है। CredScore: 900 में से {profile['score']}। पिछले 30 दिनों में नमूना आय {income:,} रुपये, खर्च {expense:,} रुपये और शुद्ध नकदी प्रवाह {net:,} रुपये रहा। यह असली ऋण निर्णय नहीं है।",
                "cashflow": f"पिछले 30 दिनों में नमूना लेजर में आय {income:,} रुपये और खर्च {expense:,} रुपये दर्ज हुए। {len(rows30)} प्रविष्टियों के बाद शुद्ध नकदी प्रवाह {net:,} रुपये है।",
                "score": f"नमूना CredScore 900 में से {profile['score']} है। सबसे मज़बूत डेमो कारक {strongest} है; {weakest} में सुधार की अधिक गुंजाइश है। यह काल्पनिक स्कोर है और ऋण निर्णय के लिए नहीं है।",
                "patterns": f"90-दिन के नमूना लेजर में {repeated_count} विवरण दोहराए गए हैं। पिछले 30 दिनों में 5,000 रुपये या अधिक की {len(high_value)} प्रविष्टियाँ हैं। ये सरल डेमो नियम हैं, धोखाधड़ी पहचान नहीं।",
                "large": "पिछले 30 दिनों की बड़ी नमूना प्रविष्टियाँ: " + ("; ".join(f"{row['description']} · ₹{row['amount']:,}" for row in largest) if largest else "अभी कोई प्रविष्टि नहीं।") + f" 5,000 रुपये या अधिक की {len(high_value)} प्रविष्टियाँ हैं।",
                "recurring": "दोहराए गए नमूना विवरण: " + ("; ".join(f"{name} ({count} प्रविष्टियाँ)" for name, count in recurring) if recurring else "अभी कोई नहीं मिला।") + ". एक ही विवरण से नियमित भुगतान साबित नहीं होता।",
                "improve": f"इस काल्पनिक प्रोफ़ाइल के लिए आय और खर्च नियमित रूप से दर्ज करें, बार-बार की स्टॉक खरीद देखें, और प्रस्तावित किस्त की तुलना {safe_emi} रुपये की अनुमानित मासिक सीमा से करें। यह डेमो जानकारी है, वित्तीय सलाह नहीं।",
                "offers": "वर्तमान काल्पनिक प्रस्ताव: " + ("; ".join(f"{offer['name']}: {offer['amount']:,} रुपये, मासिक दर {offer['rate']}, अनुमानित किस्त {offer['emi']:,} रुपये" for offer in offers) if offers else "नमूना भुगतान सीमा में कोई प्रस्ताव नहीं है।") + " ये शर्तें काल्पनिक हैं।",
            }
        return self.send_json({"answer": answers[topic], "language": language, "provider": "local-sample-rules"})

    def speech(self,payload):
        text=str(payload.get("text","")).strip();language=payload.get("language","en")
        if language not in ("en","ta","hi") or not text or len(text)>1800:return self.send_json({"error":"Choose a supported language and provide up to 1,800 characters."},400)
        lang={"en":"English","ta":"Tamil","hi":"Hindi"}[language]
        body={"contents":[{"role":"user","parts":[{"text":f"Read this text naturally in {lang}, using clear regional pronunciation and a calm, helpful tone. Speak only the supplied text: {text}","speech_metadata":{"style":f"Natural, clear {lang} pronunciation; calm and helpful."}}]}],"generationConfig":{"responseModalities":["AUDIO"],"responseFormat":{"audio":{"mimeType":"AUDIO_L16","sampleRate":24000}},"speechConfig":{"voiceConfig":{"voice":"Kore"}}}}
        try:
            result=self.gemini("gemini-3.8-flash-tts",body)
            pcm=next((p.get("inlineData",{}).get("data") for p in result.get("candidates",[{}])[0].get("content",{}).get("parts",[]) if p.get("inlineData")),None)
            if not pcm:raise RuntimeError("The speech service returned no audio. Try again.")
            raw=bytearray(base64.b64decode(pcm))
            for index in range(0,len(raw)-1,2):raw[index],raw[index+1]=raw[index+1],raw[index]
            wav=b"RIFF"+struct.pack("<I",36+len(raw))+b"WAVEfmt "+struct.pack("<IHHIIHH",16,1,1,24000,48000,2,16)+b"data"+struct.pack("<I",len(raw))+raw
            return self.send_json({"audio":base64.b64encode(wav).decode("ascii"),"mimeType":"audio/wav"})
        except RuntimeError as error:
            message=str(error)
            if "not configured" in message:
                message={"en":"Gemini is not configured. Set GEMINI_API_KEY on the computer running CredBridge, then restart the app.","ta":"ஜெமினி இன்னும் அமைக்கப்படவில்லை. CredBridge இயங்கும் கணினியில் GEMINI_API_KEY அமைத்து செயலியை மீண்டும் தொடங்கவும்.","hi":"Gemini अभी सेट नहीं है। CredBridge चलाने वाले कंप्यूटर पर GEMINI_API_KEY सेट करें और ऐप फिर से शुरू करें।"}[language]
            return self.send_json({"error":message},503)

    def create_transaction(self, payload):
        kind = payload.get("kind")
        description = str(payload.get("description", ""))[:80].strip()
        try:
            amount = int(payload.get("amount", 0))
        except (ValueError, TypeError):
            amount = 0
        if kind not in ("in", "out") or not 1 <= amount <= 100_000:
            return self.send_json({"error": "Choose income or expense and an amount from ₹1 to ₹1,00,000."}, 400)
        if not description:
            description = "Simulated customer sale" if kind == "in" else "Simulated stock purchase"
        delta = 5 if kind == "in" else -2
        detail = "UPI · Simulated customer payment" if kind == "in" else "UPI · Simulated business expense"
        with connect() as db:
            profile = db.execute("SELECT score,factors FROM profile WHERE id=1").fetchone()
            updated_score = min(850, max(300, profile["score"] + delta))
            components = json.loads(profile["factors"])
            components[3 if kind == "in" else 2] += updated_score - profile["score"]
            db.execute("INSERT INTO transactions(description,detail,kind,amount,created_at) VALUES(?,?,?,?,?)", (description, detail, kind, amount, now_iso()))
            db.execute("UPDATE profile SET score=?,factors=?,income=income+?,expense=expense+?,negotiated=0,offers=?,updated_at=? WHERE id=1", (updated_score, json.dumps(components), amount if kind == "in" else 0, amount if kind == "out" else 0, json.dumps(SEED_OFFERS), now_iso()))
            try:
                days = int(payload.get("days", 30))
            except (ValueError, TypeError):
                days = 30
            if days not in (7, 30, 90):
                days = 30
            return self.send_json(build_state(db, days), 201)

    def negotiate(self, payload=None):
        try:
            days = int((payload or {}).get("days", 30))
        except (TypeError, ValueError):
            days = 30
        if days not in (7, 30, 90):
            days = 30
        with connect() as db:
            profile = db.execute("SELECT * FROM profile WHERE id=1").fetchone()
            cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
            totals = db.execute("SELECT kind,SUM(amount) AS amount FROM transactions WHERE created_at>=? GROUP BY kind", (cutoff,)).fetchall()
            amounts = {row["kind"]: row["amount"] or 0 for row in totals}
            surplus = amounts.get("in", 0)-amounts.get("out", 0)
            safe_emi = max(0, min(3200, int(surplus * .12)))
            # Illustrative terms only: rates and payments are deliberately fictional.
            amount = min(20000, max(8000, int(surplus * .73)))
            rate_adjust = .1 if profile["score"] >= 740 else .2 if profile["score"] >= 680 else .3
            options = [
                {"name": "Demo Bank A", "mark": "A", "kind": "Best fit", "amount": amount, "rate": f"{max(1.2,1.6-rate_adjust):.1f}%", "fee": 0, "emi": min(safe_emi, int(amount/9*1.055)), "tenure": "9 months", "best": True},
                {"name": "Demo Bank B", "mark": "B", "kind": "Flexible", "amount": min(18000, amount), "rate": f"{max(1.4,1.8-rate_adjust):.1f}%", "fee": 99, "emi": min(safe_emi, int(min(18000,amount)/9*1.09)), "tenure": "9 months", "best": False},
                {"name": "Demo Bank C", "mark": "C", "kind": "Quick access", "amount": min(15000, amount), "rate": f"{max(1.7,2.1-rate_adjust):.1f}%", "fee": 75, "emi": min(safe_emi, int(min(15000,amount)/8*1.09)), "tenure": "8 months", "best": False},
            ] if safe_emi > 0 else []
            db.execute("UPDATE profile SET negotiated=1,offers=?,updated_at=? WHERE id=1", (json.dumps(options), now_iso()))
            return self.send_json({"state": build_state(db, days), "steps": [
                {"agent": "Cash-flow analyst", "result": f"₹{surplus:,} simulated monthly surplus"},
                {"agent": "Risk assessor", "result": f"Safe instalment up to ₹{safe_emi:,}/mo"},
                {"agent": "Bank offer matcher", "result": f"{len(options)} fictional lender terms compared; fee waived on best match" if options else "No offer fits the current simulated safe repayment range"},
            ]})

    def offer_action(self, payload):
        try:
            index = int(payload.get("index", -1))
        except (ValueError, TypeError):
            index = -1
        action = payload.get("action")
        if action not in ("accept", "decline"):
            return self.send_json({"error": "Choose accept or decline for this demo offer."}, 400)
        with connect() as db:
            profile = db.execute("SELECT offers FROM profile WHERE id=1").fetchone()
            offers = json.loads(profile["offers"])
            if not 0 <= index < len(offers):
                return self.send_json({"error": "That demo offer could not be found."}, 404)
            if action == "accept":
                for i, offer in enumerate(offers):
                    offer["decision"] = "selected" if i == index else "not_selected"
            else:
                offers[index]["decision"] = "declined"
            db.execute("UPDATE profile SET offers=?,updated_at=? WHERE id=1", (json.dumps(offers), now_iso()))
            return self.send_json(build_state(db))

    def reset(self):
        with connect() as db:
            db.execute("DELETE FROM transactions")
            insert_demo_history(db)
            db.execute("UPDATE profile SET score=?,income=?,expense=?,negotiated=0,offers=?,updated_at=?,factors=? WHERE id=1", (SEED_SCORE, SEED_INCOME, SEED_EXPENSE, json.dumps(SEED_OFFERS), now_iso(), json.dumps(SEED_FACTORS)))
            return self.send_json(build_state(db))


if __name__ == "__main__":
    init_db()
    print("\nCredBridge demo is running at http://localhost:8000")
    print("Simulated data only · Press Ctrl+C to stop\n")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, webbrowser.open, args=("http://localhost:8000",)).start()
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        print("\nCredBridge demo stopped.")
