# iBioSpecimen: Supplier Request Dashboard

This app lets your team publish biospecimen sourcing requests, one at a time or hundreds at once from Excel. Suppliers can browse the requests and respond.

```
supplier-dashboard/
├── server/   Node.js + Express + MongoDB (Mongoose) API
└── client/   React + Vite frontend
```

## 1. Requirements

- **Node.js 18.18 or newer** (`node -v`)
- **MongoDB**: either a local install (Community Server) or a free **MongoDB Atlas** cluster

## 2. Set up the backend

```bash
cd supplier-dashboard/server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Open `server/.env` and set at least:

| Variable | What to put |
|---|---|
| `MONGODB_URI` | e.g. `mongodb://127.0.0.1:27017/ibiospecimen` or your Atlas connection string |
| `JWT_SECRET` | a long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_ORIGIN` | the frontend URL (`http://localhost:5173` in development) |

Create the first two accounts (one admin, one supplier):

```bash
npm run seed
```

The seed script prints the login details. You can change the names, emails and passwords in `.env` (`SEED_*`) and run `npm run seed` again. Running it again resets those two accounts' passwords and changes nothing else.

Start the API:

```bash
npm run dev      # auto-restarts when you change code
# or
npm start
```

The API runs on http://localhost:5000. Check it with http://localhost:5000/api/health.

### Optional: email suppliers when new requests are published

In `server/.env`, set `NOTIFY_SUPPLIERS=true` and fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. Every active supplier then gets one email (sent as BCC) each time requests are published. If an email fails, the error is logged and publishing still succeeds.

## 3. Set up the frontend

```bash
cd supplier-dashboard/client
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and log in with an account from the seed step.

In development, the frontend calls `/api`, and Vite forwards that to `http://localhost:5000`. For production, set `VITE_API_URL` to your deployed API (for example `https://api.ibiospecimen.com/api`) and build with:

```bash
npm run build     # output in client/dist; host it on any static host (Netlify, Vercel, S3, Nginx…)
```

If you host it yourself, set up a single-page-app fallback (every path serves `index.html`) and add the site's URL to `CLIENT_ORIGIN` on the server.

## 4. How to use it (for the sourcing team)

### Upload Requests (many at once)
1. Click **Download Excel Template**. The file has a **Requests** sheet (with filters on every column) and an **Allowed Values** sheet listing the valid choices.
2. Fill in one request per row, then click **Upload Excel** (or drag the file onto the page). Instead of a file, you can also click **+ Add Row** and type the requests straight into the table.
3. Check the table. Red cells need fixing, and each one shows a short note explaining what's wrong. The summary shows Total rows / Ready / Rows with errors.
4. When every row is ready, click **Publish N Requests**. Suppliers can see the requests straight away.

> Unsaved rows are kept in your browser, so closing the tab by accident doesn't lose them.

### Single Request
A simple form for adding one request.

### Manage Requests
Search and filter all requests, change a request's status (Open → In Progress → Fulfilled → Closed), open a request to edit it, see supplier responses, and see the full change history. Requests are never deleted: **Closed** hides a request from suppliers.

### Supplier dashboard
Suppliers see every request that isn't closed, newest first. Requests from the last 48 hours have a **New** badge. Suppliers can filter by specimen type, disease, priority and status, switch between card and table view, and respond with **I can supply** or **Send a quote**. They can change their response later. The list refreshes every 60 seconds.

## 5. API reference

All endpoints except login need `Authorization: Bearer <token>`.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/api/auth/login` | anyone | `{ email, password }` → `{ token, user }` (rate-limited) |
| GET | `/api/auth/me` | logged in | current user |
| GET | `/api/requests` | logged in | filters: `specimenType`, `disease`, `priority`, `status`, `q` (admin search), `page`, `limit` (max 200). Suppliers never receive Closed requests. |
| GET | `/api/requests/:id` | logged in | `:id` = `REQ-0001` or Mongo id |
| POST | `/api/requests` | admin | one request |
| POST | `/api/requests/bulk` | admin | `{ requests: [...] }`, max 500. Every row is checked again on the server. If any row is invalid, **nothing is saved** and you get `400` with `details.rowErrors: [{ index, row, errors }]`. |
| PUT | `/api/requests/:id` | admin | edit fields (not status) |
| PATCH | `/api/requests/:id/status` | admin | `{ status }` |
| POST | `/api/requests/:id/respond` | supplier | `{ type: "can_supply" \| "quote", quantityAvailable?, pricePerUnit?, currency?, leadTimeDays?, message? }`; a second response updates the first |
| GET | `/api/requests/:id/responses` | admin | supplier responses |
| GET | `/api/requests/:id/audit` | admin | change history |

Status codes: `400` invalid input, `401` not logged in or session expired, `403` wrong role, `404` not found, `409` conflict, `413` body too large (limit 2 MB), `429` too many login attempts.

## 6. Technical notes

- **Request IDs** (`REQ-0001`, `REQ-0002`, …) come from a `counters` collection. The server reserves a whole block of numbers in one atomic `$inc`, so uploads that run at the same time never get the same ID. (Tested with two 200-row uploads at once: 400 unique, consecutive IDs.) If a publish fails partway, a few numbers may be skipped. That is normal.
- **Deadlines** are stored as plain `YYYY-MM-DD` text, so they never move a day because of time zones. Excel date cells are converted from Excel's own date number. Typed text can be `YYYY-MM-DD` or `DD/MM/YYYY`.
- **Validation** lives in two places that match: `client/src/utils/validation.js` (instant feedback) and `server/src/utils/validation.js` (the final check). The server copies only known fields, so a request can't set its own `status`, `requestId` or `createdBy`.
- If you change a dropdown list (for example, a new specimen type), update **both** `server/src/constants.js` and `client/src/utils/constants.js`.
- Passwords are hashed with bcrypt (the `bcryptjs` package, which needs no native build on Windows). The JWT is kept in `localStorage` as the spec asks. Keep the site on HTTPS in production.
- New supplier accounts: at the moment you add them with the seed script (change the `SEED_SUPPLIER_*` values) or directly in the database. A "Manage users" page would be a natural next feature.
