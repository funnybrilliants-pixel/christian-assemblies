# Manual Hostinger deployment

The user will upload the release manually. No Hostinger changes were made by this task.

## Hosting requirements

Hostinger's current official documentation lists Web Premium among plans supporting Node.js web applications. Verify the option in your account: **Websites → Add website → Web app**. Choose Express/backend and Node.js 24, rather than a static HTML upload.

Official instructions: https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/

This app requires persistent SQLite and upload storage. Confirm that your `DATA_DIR` survives restarts AND redeployment, and runs on a single instance. Do not assume the source/build directory is persistent. If your account lacks that facility, this package needs a persistent database/object-storage adaptation or hosting with a persistent volume before launch. A frontend-only upload cannot run this application.

## Upload settings

1. Upload `release/church-os-hostinger.zip`. It includes source, production build, package lock, tests and instructions. Private data, secrets, test accounts and `node_modules` are excluded.
2. Select **Express**, **Node.js 24**. Install: `npm ci`. Build: `npm run build`. Start: `npm start`. Entry file, if required: `server/index.js`.
3. Set `NODE_ENV=production` and a unique `JWT_SECRET` of at least 32 characters. Generate it locally using `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Store it in hPanel environment variables.
4. Set `DATA_DIR` to a confirmed private persistent absolute path, outside the code directory and public web root. Let Hostinger supply `PORT`. Set `TRUST_PROXY` only to the verified reverse-proxy hop count.
5. To provision the platform-wide read-only administrator, set `PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_NAME`, and a strong `PLATFORM_ADMIN_PASSWORD` before the first server start. The account is created once in the database; remove all three bootstrap variables after creation. Never use public church registration to provision platform access.
6. Deploy and enable HTTPS. Frontend and API must share one origin. Never expose SQLite or upload directories through the web root.

## Live verification

- `/api/health` returns JSON with `ok: true`.
- `/admin` and `/c/<church-slug>` load directly and after refresh.
- Create the real owner, create member access, and test each sign-in/sign-out.
- Register a visitor through the church page; confirm the record as admin.
- Upload a draft PDF, publish it, and preview/download it as a member.
- Create an activity, submit as a member, approve as admin, and verify points and sharing consent.
- Restart AND redeploy using disposable verification records. Confirm database and uploaded files survive before accepting real data.
- Verify HTTPS, headers, proxy rate limiting, upload limits and restoration from backup.
- Sign in at `/platform-admin` using the separately provisioned platform account and verify it can browse all church modules read-only. Sign in at `/admin` with a church account to confirm each church continues to see only its own workspace. Cross-church views include sensitive member records and care conversations and are logged.

## Existing data and backups

The archive creates an empty database on first boot. Existing local data has not been exported or migrated. To migrate, stop writes and back up the complete `server/data` directory, including SQLite WAL/SHM files if present and all upload directories. Restore it privately into `DATA_DIR`. Existing upload metadata contains absolute paths from the old machine; rebase these to the new storage location before serving attachments. Windows database paths are not portable to Linux unchanged.

Keep backups outside release directories. Restore database and uploads from the same snapshot. Keep the previous code archive for rollback. Never overwrite live persistent data during a code deployment.

## Limits

Email recovery, outbound email, payments and external messaging are not configured. The UI does not send recovery emails. The auth limiter is in-process; this release is for one Node process with persistent SQLite. Multi-instance hosting needs shared storage and rate limiting. Configure and test recovery before relying on unattended account recovery.
