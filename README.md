# AI Support Desk

A self-initiated software and automation project by Denzel Shato. A support request enters an n8n workflow, is classified and evaluated against a staff-maintained knowledge base, and is recorded for a human operator in a Next.js dashboard.

The goal is to automate routine support without allowing an AI model to freely invent customer-facing troubleshooting instructions.

## Architecture

- **Intake:** n8n form, validation, deployment configuration gate and rate limits.
- **Classification:** Gemini categorizes and prioritizes requests and evaluates knowledge-base coverage.
- **Persistence:** Firestore stores tickets, knowledge-base articles, audit events, rate-limit claims and send records.
- **Response:** eligible low/medium-priority requests receive a knowledge-base-grounded automatic acknowledgement; unsupported, uncertain or high-priority requests are escalated for staff attention.
- **Operator dashboard:** Next.js, TypeScript, React and Firebase Admin. Operators review tickets, approve responses, inspect escalations and resolve or reopen tickets.
- **Delivery:** Gmail through n8n; the approved-response path uses a separate authenticated webhook and duplicate-safe send records.

## Design decisions

- **Grounded replies:** automatic troubleshooting guidance uses selected sentences from staff-written articles rather than unrestricted model-generated advice. Classification and article selection can still be wrong; this is not a guarantee against every incorrect response.
- **Human review:** when the request is not adequately covered, or escalation is required, the workflow routes it to staff instead of supplying unsupported guidance.
- **Failure handling:** deployment validation fails closed; the intake has duplicate detection, bounded retries, rate-limit claims and rescue notification paths. A separately configured error workflow handles unhandled failures.
- **Server-only data access:** signed-cookie authentication protects dashboard APIs. The included Firestore rules deny all client access; trusted server processes use service accounts. Actual deployed rules must be checked independently.
- **Explicit ticket state:** resolving and reopening are independent of sending an email; the dashboard uses transaction-backed state changes and audit events.

## Local development

Use a Node version compatible with the pinned dependencies and the Node test runner. Node 22 was used by the owner during development.

```bash
npm ci
cp .env.example .env.local
npm run auth:hash
npm run dev
```

Configure the Firebase Admin credentials and authentication variables documented in `.env.example`. The password-hash script generates the hash for the configured dashboard password. Keep all real credentials, salts, webhook secrets and live workflow exports out of Git. Configure any additional integration settings according to the relevant deployment documentation before exercising sends.

Open http://localhost:3000.

```bash
npm test
npx next typegen
npm run typecheck
npm run lint
npm run build
```

For the automation, import the repository workflow templates into a test n8n instance, bind the correct Gemini, Firestore and Gmail credentials, configure deployment-specific values, then verify the workflows before activation. See [deployment configuration](docs/n8n-deployment-config.md), [failure alerts](docs/n8n-failure-alerts.md) and [dashboard behavior](docs/dashboard.md).

## Verification and deployment status

| Evidence | Status |
| --- | --- |
| 371 automated tests | Passed in the previously reported owner and Claude runs; not rerun for this documentation-only commit |
| Intake, routing, send protection and failure handling | Implemented in repository; automated tests and documented limitations are not equivalent to live-service validation |
| Oracle Cloud / self-hosted n8n migration | Reported by the owner; exact active workflow revisions and current end-to-end results not independently verified |
| Firestore rules | Restrictive policy exists in Git; deployed policy not confirmed here |
| Gmail, Gemini, Firestore | Prior successful service interactions reported by owner; current self-hosted execution evidence pending |

See [deployment verification status and protocol](docs/n8n-verification.md) for the outstanding checks.

## Known limitations

This is a portfolio demonstration, not a claim of production uptime, customer adoption or measured business outcomes. Article selection and classifications may be incorrect. A failed Gmail service can also affect Gmail-based alerts. Live credential configuration, retention, deployment rules and recovery behavior must be verified for each deployment. The dashboard uses a configured operator login rather than a complete multi-tenant support organization model. Do not expose real customer records or reusable credentials in public demos.
