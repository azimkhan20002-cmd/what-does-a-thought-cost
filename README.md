# What Does a Thought Cost?

An interactive financial broadsheet & unit-economics simulator explaining the real money behind every AI answer — from typing a prompt to tokens, GPU rental, prompt caching, freemium subscriptions, training amortization, and monthly operating profit.

## Interactive Sections
- **The Tour (6 Stops):** Step-by-step walkthrough from tokenization to GPU rental, per-token pricing, the all-you-can-eat subscription trap, scaling free vs. paid users, and fixed training amortization.
- **The Lab (Finance Lead's Desk):** 14 interactive levers including **Input vs. Output Token Cost Ratio (1×–8×)**, **Context & History Tokens**, and **Prompt Cache Hit Rate (0%–90%)**, paired with **5 one-click real-world AI economics presets** (*Baseline Model*, *Consumer Freemium AI*, *Reasoning Model*, *Enterprise RAG SaaS*, *Open-Weight Fine-Tune Host*), a live ledger-formatted monthly income statement, waterfall chart, tornado sensitivity ranking, and breakeven curve.
- **The Challenge:** 5 structured finance missions where you fix margins and hit breakeven by adjusting as few levers as possible.
- **The Field Guide & Method:** 28 plain-English AI/finance terms populated with your live numbers, plus full model transparency.

## Tech Stack
Pure zero-dependency HTML5, CSS3 (day/night editorial themes), and modular vanilla JavaScript. Runs completely client-side with zero external API keys required.

## Run Locally
```bash
python3 -m http.server 8000
```
Then open `http://localhost:8000`.
