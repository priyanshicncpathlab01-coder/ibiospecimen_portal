# Research Network — Authentication Frontend

Login, multi-step signup, password reset, email verification and organization-verification screens for a global B2B
biomedical research marketplace. Built with React 18 + Vite, React Router, Tailwind CSS, React Hook Form, Axios and Lucide icons.

> **Backend:** the Spring Boot + PostgreSQL API lives in [`backend/`](backend/README.md). Start it first, then run this
> frontend with `VITE_AUTH_MODE=api` (the default). Demo mode is only a UI preview that runs without a backend.

## Quick start

```bash
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
npm run dev                   # http://localhost:5173
```

| Script            | What it does                         |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Dev server with hot reload           |
| `npm run build`   | Production build into `dist/`        |
| `npm run preview` | Serve the production build locally   |

### Environment variables

| Variable            | Example                       | Notes                                                        |
| ------------------- | ----------------------------- | ------------------------------------------------------------ |
| `VITE_API_BASE_URL` | `http://localhost:8080/api`   | Spring Boot API base URL. Set per environment, never hardcode. |
| `VITE_AUTH_MODE`    | `api` or `demo`               | `demo` works only under `npm run dev`; builds always use `api`. |
| `VITE_APP_NAME`     | `ResearchBridge`              | Placeholder brand name shown in the UI.                       |

## Demo mode vs. real backend

| | `VITE_AUTH_MODE=api` (default) | `VITE_AUTH_MODE=demo` |
|---|---|---|
| Where accounts live | Your backend + PostgreSQL | This browser tab's `sessionStorage` only |
| Credentials | Checked by the backend | Checked against accounts created via signup in this tab — wrong passwords are rejected |
| Email verification | Real email link | "Open verification link" demo button |
| Organization approval | Admin queue at `/admin/verifications` | "Approve / Reject organization" demo buttons |
| Security | Depends on the backend | **None — never use with real data** |

A yellow banner is shown on every page in demo mode, and the demo service lives in its own file
(`src/services/demoAuthService.js`) so it can be deleted without touching the UI.

## Routes

| Path                    | Access                       | Purpose                                         |
| ----------------------- | ---------------------------- | ----------------------------------------------- |
| `/login`                | Signed-out only              | Sign in                                         |
| `/signup`               | Signed-out only              | 3-step registration                             |
| `/forgot-password`      | Signed-out only              | Request a reset link                            |
| `/reset-password?token` | Anyone                       | Set a new password from an emailed token        |
| `/verify-email?token`   | Anyone                       | Confirm the emailed verification token          |
| `/verification-pending` | Signed in                    | 4-step status, resend email (rate limited)      |
| `/dashboard`            | Signed in                    | Placeholder workspace; marketplace locked until approved |
| `/admin/verifications`  | Signed in + `PLATFORM_ADMIN` | Approve/reject pending organizations            |

Signed-out users hitting a protected route go to `/login` and return to that route after signing in. Users whose access
is not yet approved are sent to `/verification-pending` instead.

## Backend integration

The full API reference, database schema and security design are in [`backend/README.md`](backend/README.md).
On the frontend side:

- All calls go through `src/services/apiClient.js` with `withCredentials: true`. The session is a server-side session
  identified by an **HttpOnly cookie**. No token is ever stored in JavaScript, `localStorage` or `sessionStorage`.
- Before the first `POST`, the client calls `GET /auth/csrf` to obtain Spring Security's `XSRF-TOKEN` cookie and echoes it
  as `X-XSRF-TOKEN`. If the token is stale (`403`), it fetches a fresh one and retries once.
- A `401` from any non-login endpoint signs the user out in the UI and protected routes redirect to `/login`.
- `src/services/authService.js`: signup, login, logout, `/auth/me`, verify email, resend, forgot/reset password.
- `src/services/organizationService.js`: verification status, own organization, organization members.
- `src/services/adminService.js`: platform-admin organization review queue.
- Server-side field errors (`fieldErrors: [{ field, message }]`) are mapped back onto the right signup step, e.g.
  `organization.city` → step 2.

## Project structure

```
src/
├── components/   Button, Input, PasswordInput, Select, Checkbox, ProgressSteps, PasswordRequirements,
│                 VerificationTimeline, Alert, ToastViewport, DemoModeBanner, DemoControls, …
├── context/      AuthContext (session state), ToastContext (notifications)
├── hooks/        useAuth, useToast, useVerificationStatus, useResendCooldown
├── layouts/      AuthLayout (split brand panel), CenteredLayout, AppLayout
├── pages/        Login, Signup, ForgotPassword, ResetPassword, VerifyEmail, VerificationPending,
│                 Dashboard, AdminVerifications
├── routes/       AppRoutes, ProtectedRoute, PublicOnlyRoute
├── services/     apiClient (Axios + CSRF), apiAuthService, organizationService, adminService, demoAuthService, errors
├── utils/        validation, countries, constants, access helpers
├── App.jsx
└── main.jsx
```

## Not included yet

Specimen marketplace, payments and advanced dashboard features are intentionally out of scope. The Terms of Service and
Privacy Policy links point to `/terms` and `/privacy`, which still need real pages.
