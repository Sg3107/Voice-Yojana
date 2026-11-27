# VoiceYojana (वॉइस योजना · వాయిస్ యోజన)

A voice-first assistant that tells people in India which government schemes they qualify for, in Hindi, Telugu or English, and **speaks up when a new scheme launches that fits them**.

Theme: Public infrastructure and civic services. Built for the "India Runs on Voice" hackathon.

## Run it (one command, no keys needed)

```bash
docker compose up --build
```

Open http://localhost:8000 in **Chrome** (best support for Hindi and Telugu speech).

No API key is required. Voice uses the browser's built-in speech tools. An optional `ANTHROPIC_API_KEY` (see `.env.example`) only improves the admin "extract rules from pasted text" feature; without it the app shows "AI key not set" and uses basic pattern parsing.

Without Docker: `pip install -r requirements.txt && uvicorn backend.app:app --port 8000`

## 5-step demo

1. Pick a language. Answer the spoken questions by voice, or type if the mic is blocked. Or press **Demo: Lakshmi** to skip onboarding.
2. See matched schemes, each with **why you qualify**. Press Listen to hear it.
3. Open **Admin** (top right). Fill a scheme (for example: women, occupation artisan) and press **Add scheme and alert matching users**.
4. Within a few seconds the app **speaks an alert** to the saved user. Say or press "yes".
5. The guidance screen lists documents (tick what you have; it tells you what is missing) and warns never to pay an agent.

Use **Reset demo** in Admin between takes.

## How it works

- `backend/matcher.py`: eligibility is decided by **plain code rules**, never by an AI.
- `backend/parser.py`: turns spoken answers (en/hi/te) into profile fields, no key needed.
- `backend/app.py`: API, scheme store, alert queue, optional LLM rule extraction.
- `backend/data/schemes.json`: sample schemes with rules in three languages.
- `frontend/`: the voice UI (Web Speech API), polling for alerts every 3 seconds.

## What is real and what is not (honest limits)

- Scheme data is a **sample of 13 entries, simplified, and unverified**. Every entry has `"verified": false`. Always confirm at the official office or portal. The finale build syncs the full myScheme dataset.
- Alerts are spoken in the app. Real phone calls and WhatsApp voice notes are the next step.
- Matching says someone *may* qualify. It cannot guarantee a benefit.
- Profiles are stored in `runtime/profiles.json` for the demo. Users can delete their data in the app.
