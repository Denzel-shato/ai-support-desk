# Portfolio screenshot capture

This is an isolated capture harness for the existing dashboard UI, not a production demo mode or authentication bypass. It uses the actual Next.js app, actual local login with ephemeral credentials, and synthetic HTTP responses. No production data, Firebase credentials or live n8n workflows are required. Screenshots illustrate the UI only, not actual email delivery or operational verification.

## Run on a clean clone (Node 22 or newer)

```bash
git clone --branch portfolio/screenshot-capture --single-branch https://github.com/Denzel-shato/ai-support-desk.git ai-support-desk-capture
cd ai-support-desk-capture
npm ci
npm run build
export PLAYWRIGHT_DIR="$(mktemp -d)"
npm install --prefix "$PLAYWRIGHT_DIR" --no-save --package-lock=false playwright@1.51.1
"$PLAYWRIGHT_DIR/node_modules/.bin/playwright" install chromium
export CAPTURE_OUTPUT="$(mktemp -d)"
node --experimental-transform-types scripts/portfolio-capture/capture.mjs
echo "$CAPTURE_OUTPUT"
```

Do not copy environment files or production credentials into this checkout. Never run the script against a deployed URL. The script starts a loopback-only server with freshly generated credentials and a restricted environment. Browser API requests are fulfilled by fixtures, non-GET and external requests are refused, and unexpected requests or page errors fail the capture. No application or authentication code is changed.

## Output

- SD-00: overview (statistics calculated by the actual overview functions).
- SD-01: blocked CSV troubleshooting reply and editable review.
- SD-02: escalation list (covered Avery ticket is intentionally absent because it was not escalated).
- SD-03: password-reset knowledge article.
- SD-04: uncertain delivery and reconciliation state.

Desktop is 1440×900 and mobile 390×844 CSS pixels, both at 2×. Additional mobile scroll views and full-page captures support editorial crops. A manifest records the source commit, capture time, frozen fixture clock and image metadata. The demo clock is fixed on 2026-12-03; this is not a record of live support activity.

Review every image before publication. Check text legibility, fixture labels, absence of real personal data, and correct states. Label captures on the portfolio as actual product UI populated with synthetic demo data. Do not use these images as proof of live service behavior. No email screenshot is generated because no email is sent.

## GitHub Actions

If the optional capture workflow is present and Actions is enabled, its artifact contains the PNGs and manifest. It is isolated to the capture branch and does not deploy. Download the artifact and inspect the output before adding selected images to the Portfolio Phase 1 mockups.

The fixture routes only implement the GET requests required for the five fixed screenshots; they are not a general purpose mock server or an integration test suite.
