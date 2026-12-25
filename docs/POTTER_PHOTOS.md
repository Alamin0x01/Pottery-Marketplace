# Potter photo submissions

Open /potter on the storefront. Use HTTPS or localhost for live camera preview. A phone accessing a laptop through plain HTTP on a LAN may only offer the native photo picker. Allow camera access, capture or select an image, check the preview and press ছবি পাঠান. Reload to verify the latest four photos.

## One-time access setup

Use an existing Firebase email/password user and an active potter in the same environment. Verify the account belongs to the potter. An admin registering a potter does not automatically grant access to a customer account. The trusted operator links the Firebase Auth UID to the potter ID once. No new environment variables are required.

Run from backend with the emulators running and the backend .env pointing to them. Replace both placeholders with the actual local identifiers.

    node --env-file=.env scripts/link-potter.js <AUTH_UID> <POTTER_ID> --emulator

The command rejects disabled, admin, demo and already conflicting accounts. For a production link, obtain explicit approval for the exact command and data change first. Production requires --production and matching server configuration. Never put service credentials in the browser.

## Storage and limits

The authenticated API reads potter_access/{uid}.potterId and verifies the active potter in a transaction. POST /api/potter/photos saves a pending JPEG at potters/{potterId}/submissions/{id}. GET on the same path returns the four most recent entries. Browser clients have no direct Firestore access. Retry the same preview to reuse its ID. No Cloud Storage or public image URL is used. No automatic publication, AI generation or offline upload is included.

The browser re-encodes files up to 20 MiB, with a maximum output of 1200 pixels along the longer edge and 300 KiB before base64. The API checks JPEG decoding and size. Stored photos count toward Firestore storage and reads consume bandwidth. Monitor free quota before wider use.

## Local verification

Run npm test in web and backend, and npm run build in web. The backend emulator suite includes tests/emulator/submissions.test.js which uses simulated authentication and local Firestore. Test a real camera separately on HTTPS, including permission denial, retake, gallery selection, retry and reload.

## Admin drafts from approved photos

In Admin, open Potters → a potter → Photo review. Approve a pottery photo and select Create listing draft. Use manual entry or confirm permission to send the image to Google Gemini. Avoid photos with people or private details. Free-tier inputs may be used for product improvement.

Set GEMINI_API_KEY on the API server only. For local emulator development, place it in the ignored backend/.env.gemini file and run this from backend with Auth and Firestore emulators running:

    node --env-file=.env.emulator-backup --env-file=.env.gemini src/server.js

Use only a free-tier project without billing. The allowed GEMINI_MODEL defaults to gemini-3.1-flash-lite. Production secrets must use backend environment settings. No key is needed for manual drafts.

POST /api/admin/potters/:id/photos/:photoId/generate uses the approved JPEG, general instructions and a fixed schema. A transaction caps calls at 3 per photo and 20 per UTC day across this database. Each attempt counts even if the upstream service fails. An existing draft is returned without another call. PUT on the sibling /draft path saves validated manual edits with optimistic version checks. Both routes require a non-demo admin.

The submission stores listing, draftVersion and draftSource. These drafts stay private and do not create a public product, set pricing or change stock.

## Publish a reviewed listing

Open Potters → Photo review, check the saved draft and choose Set price & publish. Enter a whole-taka price (1–10,000,000) and an initial stock (1–10,000). Publish product makes the listing available to customers. The Products tab shows current stock after orders.

POST /api/admin/potters/:id/photos/:photoId/publish expects price, stock and the current draft version. A non-demo admin must approve the photo first. A Firestore transaction checks the seller, approval, draft version and duplicate publication, creates the catalogue product, links the submission and records an audit event. Published drafts are locked.

GET /api/products/:id/photo serves a JPEG only for an approved product with an active seller and matching approved submission. The original photo remains in Firestore. No Cloud Storage setup or new environment variables are needed.
