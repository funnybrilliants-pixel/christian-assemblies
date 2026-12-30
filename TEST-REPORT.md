# Verification report

## Automated checks

`npm test` runs 13 API integration scenarios against an isolated production server and temporary database, plus focused date-format and report-export tests (15 tests total):

1. Admin registration/login, duplicate rollback and malformed input.
2. Public church lookup, visitor signup, unknown/ambiguous church rejection, visitor conversion and duplicate conversion rejection.
3. Member/admin permissions, linked profiles, homepage validation, profile category persistence, password changes and dashboard metric privacy.
4. Sermon draft privacy, PDF validation/upload/publish, cross-tenant isolation, notes/bookmarks, upload path input stripping and deletion cleanup.
5. Required activity answers, duplicate submission, member review denial, approval with zero points, private sharing default and submission cleanup.
6. Private prayer owner editing, visibility sharing, status protection, same-tenant and cross-tenant isolation, and deleted-account rejection.
7. Care group configuration, custom focus areas, facilitator roles and metadata isolation.
8. Care consent, pseudonymous join approval and private chat.
9. Care reporting, moderation, revocation and per-group aliases.
10. Accountant attendance access without member-record access.
11. Platform administrator bootstrap/login, cross-church read-only data access, pagination, tenant isolation, audit logging, and every data-source query.
12. Platform administrator access to private care content through the audited read-only view.
13. Production routes, API JSON 404, security headers, logout revocation and auth rate limiting.

All 13 integration scenarios and both focused tests passed. Production build passed. `npm audit` reported **0 known vulnerabilities** in the previous audit; this registry result is not proof of application security.

## Browser verification

Used isolated local test data, not the existing church database:

- Visitor: opened a church page, submitted signup, confirmed the admin received the visitor record, and checked invalid church links show a not-found page. Visitor and member sign-in buttons continue to their intended forms even when another account is already signed in.
- Admin: created member access and a published activity, reviewed and approved the response, changed a phone-based member password, and created a care group with a custom focus area.
- Member: signed in with both the original and updated phone login, submitted an activity, saw its approved history and points, and could not see church-wide member/visitor counts.
- Privacy: an unshared approved reflection stayed out of the community feed; prayer-request visibility can be selected and is honored for other members.
- Duplicate handling: an already-submitted activity displays its current status rather than offering another submission.
- Production CSP: Google Fonts stylesheet and font hosts are explicitly allowed while other policy restrictions remain in place.
- Clean production-mode browser check: workspace creation, visitor signup while an admin session existed, member-login creation and phone sign-in all worked; reload produced no browser console errors or failed requests.
- Portal separation: a church owner signed in at `/admin` and did not see the platform-only “All Churches” navigation item; a platform administrator signed in at `/platform-admin`, saw its separate “All Churches” console and both test churches, opened a member record, and verified sensitive fields were visible in the read-only detail view.

## Fixes

Registration schema mismatch and partial tenant creation; slug normalization/collision guard; IPv4 host misidentified as a church subdomain; invalid visitor links rendering as generic churches; visitor/member calls-to-action bypassing their requested forms for an existing session; client-supplied upload paths; filesystem metadata leaks; draft media/announcement visibility; zero-point awards; atomic member-profile creation and category saving; member dashboard exposing church-wide counts; member login-password edits being stripped and phone IDs rejected by email validation; duplicate activity submissions not shown in the UI; missing prayer-sharing control; custom care focus areas rejected by the API; timezone-shifted sermon defaults; orphan submissions/bookmarks/notes and audio deletion; media-less sermon publication; empty published activities; prayer status protection; opt-in sharing; member course progress shared between accounts; Accountant attendance view failing on an unrelated members permission; role navigation exposing inaccessible modules; silent profile/homepage load failures; production font hosts blocked by CSP; production static serving/JSON errors; production secret length; current-user checks/logout revocation; authentication throttling; security headers; pinned dependencies; false email-recovery claims; signup duplicate-click prevention; narrow sign-out layout and navigation accessibility labels; separately provisioned read-only platform administration with cross-tenant access logs.

## Boundaries

No deployment was performed, as requested. Live Hostinger runtime, persistent storage, HTTPS/proxy configuration and backup restore remain unverified. Platform access requires a separately provisioned account; no public platform-admin signup or cross-church write operation is available. Email recovery and external integrations remain unconfigured. Browser coverage is representative, not exhaustive. No malware scan, load test or independent security assessment was performed. These checks cannot guarantee the absence of every bug.

Research:

- https://expressjs.com/advanced/best-practice-security/
- https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
