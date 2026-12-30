# Church OS

React/Vite frontend and Express API with SQLite and private uploads. Use Node.js 24 LTS (minimum 22.13).

## Development

Run `npm ci` then `npm run dev`. Open http://localhost:5173/admin to create or manage a church workspace. The separate SaaS platform console is at `/platform-admin`. The API runs on port 4000. Public pages use `/c/<church-name-slug>`.

## Checks

Run `npm run build`, `npm test`, and `npm audit`. Tests use temporary storage and never touch your existing church database. `npm run smoke` runs the same isolated checks. See TEST-REPORT.md for coverage and limitations.

## Production

Set environment variables in the hosting control panel, then use `npm start`. Express serves both `dist` and `/api`, including deep links. Uploading only `dist` cannot provide accounts or member workflows.

- `NODE_ENV=production`
- `JWT_SECRET`: unique random secret, at least 32 characters; required in production.
- `DATA_DIR`: private persistent absolute path outside the deployed source/public web root.
- `PORT`: hosting-assigned port, local default 4000.
- `HOST`: default 0.0.0.0.
- `TRUST_PROXY`: verified reverse-proxy hop count; otherwise leave unset.
- `MAX_SERMON_PDF_SIZE`, `MAX_SERMON_COVER_SIZE`, `MAX_SERMON_AUDIO_SIZE`: defaults 25mb, 5mb and 50mb.
- Optional first-run platform administrator provisioning: set `PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_NAME`, and `PLATFORM_ADMIN_PASSWORD` (8–1,024 characters) together. The account is created only when the email is not already in the platform-admin table. Keep the password in a secret manager and remove all three bootstrap variables from runtime configuration after first boot.

.env.example documents these settings; the app reads its process environment, not that file. Read DEPLOYMENT.md before manual Hostinger upload. Build the release on Windows using `powershell -File scripts/package.ps1`.

## Operations and security

Passwords use salted scrypt. Sessions expire after 12 hours, check current users, and are revoked on successful logout. Rotate JWT_SECRET to revoke all sessions. Browser bearer tokens currently use localStorage: do not add untrusted scripts or weaken Content Security Policy.

Platform administrators sign in through `/platform-admin`, separate from each customer church’s `/admin` workspace. They have read-only access across all church workspaces, including private member data. Cross-church data views are logged. Ordinary church administrators remain scoped to their own church.

This release supports one Node process and persistent SQLite storage. The auth limiter uses process memory and client IP; verify TRUST_PROXY on the actual host. Multi-instance deployment needs shared persistence and rate limiting. Upload signature validation is not malware scanning. Back up database and uploads together.

Email recovery, outbound email, payments and external messaging are not configured. Recovery UI accurately reports that no email is sent. No test run can guarantee that every defect has been found.
