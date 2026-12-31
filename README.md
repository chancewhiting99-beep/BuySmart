# BUY SMART

**Know your numbers before you buy.**

BUY SMART is a reseller sourcing and profitability decision tool. The frontend is a Vite static site backed by Supabase Edge Functions, Auth, and Postgres.

## Local development

1. Copy `.env.example` to `.env` and set the Supabase project URL and publishable key.
2. Run `npm install`.
3. Run `npm run dev`.
4. Run `npm run build` to create `dist/`.

## Render static-site settings

- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

Never put service-role keys, Stripe secrets, Keepa keys, or OpenAI API keys in frontend environment variables or this repository. Those belong in backend secret storage.

## Evidence integrity

Amazon catalog and price-history results from Keepa are not eBay completed-sale evidence. Keep verified sold evidence separate from asking prices and estimates.
