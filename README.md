# Payload Obfuscator

An educational FastAPI web app for **command obfuscation** and **filter/WAF bypass** payloads, based on Hack The Box command-injection lessons.

> For authorized security testing and education only. The tool builds payload strings — it never executes commands or contacts a target.

## Scope

The technique library is intentionally limited to two areas:

- **Command Obfuscation** — base64/hex/ROT13/reverse/tr, character shifting, here-string and xxd variants, case manipulation, `$IFS`, tabs, brace expansion and more.
- **Filter & WAF Bypass** — quote/backslash/caret insertion, case switching, URL/double-URL/Unicode/hex encoding, comment injection, environment-variable slicing, pipe alternatives, and filter-identification guidance.

General command-injection material (separators, subshells, redirection, blind/timing, OS-specific shells) is out of scope.

## Features

- Checklist UI with search, platform and difficulty filters
- Reference examples and per-technique caveats
- Independent generation or **chaining** of techniques (in checklist order)
- Copy single / copy all / copy final chained payload
- Export to TXT, JSON and CSV
- Theme-aware light/dark UI with a filter-identification guide
- JSON API with validation, health/stats endpoints and graceful error responses

## Quick start

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

Open <http://localhost:8000>.

Configuration is via environment variables: `HOST`, `PORT`, `LOG_LEVEL`, `MAX_COMMAND_LENGTH`, `MAX_TECHNIQUES`, `CORS_ORIGINS`.

## API

| Endpoint | Description |
|---|---|
| `GET /api/health` (or `/health`) | Health check and library stats |
| `GET /api/categories` | Categories with counts |
| `GET /api/techniques` | Flat catalogue; `category`, `platform`, `tag`, `difficulty`, `search` filters |
| `GET /api/techniques/{id}` | Single technique |
| `POST /api/generate` | Generate payloads |

Example request:

```json
{
  "base_command": "cat /etc/passwd | grep root",
  "selected_techniques": ["env_slice", "pipe_alternative", "quote_insert"],
  "chain": true
}
```

## Project structure

```
payload-obfuscator/
├── main.py                  FastAPI app, schemas, error handling
├── obfuscation/
│   ├── techniques.py        Technique catalogue + metadata
│   └── engine.py            Transformation functions and chaining
├── templates/               index.html, results.html
├── static/                  css/style.css, js/app.js
└── requirements.txt
```

## Deploy the live FastAPI app on Render

This repository includes [`render.yaml`](render.yaml) for deploying the **original Python backend and web UI**, not a JavaScript recreation.

1. Sign in to [Render](https://dashboard.render.com/) and connect your GitHub account.
2. Choose **New → Blueprint**, select `hikmat-m/payload-obfuscator`, and review the service settings and price before confirming.
3. The Blueprint uses Python 3.11, installs `requirements.txt`, and starts `uvicorn main:app --host 0.0.0.0 --port $PORT`.
4. When deployment completes, verify the home page and `/api/health` endpoint.
5. Copy the actual `https://....onrender.com` service URL into your portfolio's project card. Do not assume a URL before Render assigns it.

Render's free-tier availability, limitations, and pricing can change. Free instances may sleep when idle and take time to wake up. No custom domain is required to link this app from the portfolio.

## Disclaimer

Use only on systems you own or have explicit written permission to test.

## Portfolio context

This educational project demonstrates FastAPI development, input validation, a transformation engine, and a web interface for studying command obfuscation techniques in **authorized, controlled environments**. It complements my Hack The Box and TryHackMe offensive-security training.

- [Hack The Box](https://profile.hackthebox.com/profile/01a09188-1f31-706c-b85a-f3b800cbbb9e)
- [TryHackMe](https://tryhackme.com/p/hmat)
- [LinkedIn](https://www.linkedin.com/in/hikmat-mammadli/)

The application generates strings for analysis; it is not evidence of bypassing any real-world security control.
