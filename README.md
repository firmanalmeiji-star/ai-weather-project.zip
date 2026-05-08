# AI Weather — Intelligent Local Weather Prediction

SaaS platform prediksi cuaca untuk operasional pertambangan batubara, dibangun untuk PT Berau Coal.

## Fitur
- 🌤️ **Dashboard** — Overview cuaca & generate forecast
- 🗺️ **Forecast** — Map view (Leaflet + OSM) & table view dengan filter tahun/horizon/model
- 🤖 **AI Recommendation** — Rekomendasi operasional berbasis rules + LLM (Claude + web search)
- 📊 **Monitoring** — Akurasi prediksi vs aktual (Recharts) & distribusi mingguan
- 📁 **Upload Dataset** — CRUD konfigurasi dataset & upload data
- 🔐 **Role-Based Access** — 4 role: Admin, Data Operator, Ops Manager, Viewer
- 💾 **Persistent Storage** — localStorage-based database

## Demo Accounts (password: 1234)
| Email | Role | Akses |
|---|---|---|
| budi@mining.co.id | Admin | Full akses |
| siti@mining.co.id | Data Operator | Dashboard, Forecast, Upload |
| dewi@agritech.com | Ops Manager | Dashboard, Forecast, Monitoring |
| andi@energy.id | Viewer | Dashboard, Forecast saja |

## Deploy ke Netlify

1. Push repo ke GitHub
2. Netlify → Add new site → Import from GitHub
3. Build settings otomatis dari `netlify.toml`
4. Set environment variable: `ANTHROPIC_API_KEY` = *(dari console.anthropic.com)*
5. Deploy!

## Local Development
```bash
npm install
npm run dev
```

## Tech Stack
React 18, Vite, Recharts, Leaflet + OSM, Netlify Functions, Anthropic API (Claude Sonnet + Web Search)
