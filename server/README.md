# Volleyball Malawi Backend

Express API that replaces the page's localStorage persistence so teams,
fixtures, chat, gallery posts and donations are shared across all visitors.

## Run

```bash
cd server
npm install
npm start          # listens on http://localhost:3000
```

Data is persisted to `server/data/db.json` (set `DATA_DIR` to override).
The server also serves the site itself, so opening http://localhost:3000/
serves `volleyball-malawi.html`.

If the API is hosted on a different origin than the page (e.g. the page on
GitHub Pages and the API on Render/Railway), set
`window.API_BASE = 'https://your-api-host'` in a script tag before the main
page script. CORS is already enabled.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/teams` \| `/api/fixtures` \| `/api/chat` \| `/api/gallery` \| `/api/donations` | List items (`?since=<timestamp>` for deltas) |
| POST | same paths | Create an item |
| PUT | `/api/<collection>/:id` | Update an item (e.g. gallery comments, fixture results) |
| DELETE | `/api/<collection>/:id` | Remove an item |
| GET | `/api/stats` | Totals + donation leaderboard |
| GET | `/api/health` | Health check |
