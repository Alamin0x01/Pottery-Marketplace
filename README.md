# Mati — Handmade Pottery Marketplace

Mati helps potters in Bangladesh sell online without having to write a product listing. Potters submit a photo through a Bangla interface, an administrator reviews and publishes the piece, and customers can browse the collection and request an order.

**[Visit the shop](https://mati-marketplace.vercel.app/)** · [Potter app](https://mati-marketplace.vercel.app/potter) · [Admin dashboard](https://mati-admin-mu.vercel.app/login) · [Watch the demo](https://www.youtube.com/watch?v=BntG-A9cGMc)

![Terracotta vessel, tea cups and a bowl in the Mati storefront banner](web/public/images/clay-studio.jpg)

**Team Shinigami** · International AI Builders Congress finalist

## Explore the marketplace

Open the [collection](https://mati-marketplace.vercel.app/shop) without signing in. Search for **Shapla**, open a product and check its price and availability. Try the **মাটি সহকারী** chat with “৫০০ টাকার মধ্যে কী আছে?” or “How do I clean a clay pot?”

> The public site uses live inventory. Stop before **Send order request** when exploring. Submitting an order reserves stock. The potter and admin interfaces require authorized accounts.

## How it works

1. **Submit a photo.** A linked potter uses a phone or laptop camera, or selects an image from the gallery. The potter can preview the image, retake it and check the review status in Bangla.
2. **Review and publish.** An admin approves or rejects the private submission. With consent, Gemini can draft a name, description, category, material and tags. The admin checks the draft or writes it manually, then sets the price and available quantity.
3. **Request an order.** Customers filter products by category or price, add pieces to their cart and enter delivery details. Checkout reserves stock in a Firestore transaction. The buyer and potter agree on the final price by phone. Mati does not collect online payments.
4. **Track delivery.** Admins record contact, confirmation, processing, dispatch and delivery. Guests use a private tracking link. Signed-in customers can also view order history. Cancelling an eligible order restores the reserved stock.

### Bilingual shopping assistant

Mati uses **retrieval-augmented generation (RAG)** to answer questions in Bangla and English. The API matches keywords against the public Firestore catalogue and five pottery guides. It checks up to 48 available products and returns up to three matching product cards.

Gemini can summarize the retrieved information. The API supplies prices, stock and links directly from the catalogue. If generation is unavailable, the assistant still returns matching products or guide text. See [how retrieval and fallback work](docs/MATI_CHAT.md).

## Architecture

| Application | Responsibilities | Stack | Local URL |
| --- | --- | --- | --- |
| [Customer and potter web app](web/) | Storefront, photo capture, chat, checkout and tracking | React, Vite, Tailwind CSS | [localhost:5173](http://localhost:5173/) |
| [Admin dashboard](admin/) | Photo review, publishing, inventory and orders | React, Vite, Tailwind CSS | [localhost:5174](http://localhost:5174/) |
| [REST API](backend/) | Authorization, validation, transactions and Gemini requests | Node.js, Express, Zod, Firebase Admin SDK | [API health](http://localhost:4000/api/health) |

Both clients use **Firebase Authentication** for sign-in and call the Express API for data. The API verifies identity and permissions before accessing **Cloud Firestore**. Firestore rules deny direct browser access.

The browser compresses each submission to a JPEG of at most 300 KiB before base64 encoding. The API validates it and stores it in Firestore under the potter’s record. The deployed photo workflow requires neither Firebase Cloud Storage nor dedicated hardware.

<details>
<summary>Device support and original proposal</summary>

The [original proposal](docs/cloudcamp.pdf) described an ESP32-S3 camera. The repository includes device registration, assignment, credential management and an authenticated heartbeat endpoint. Dedicated camera firmware, device photo uploads and hardware notifications remain outside the current release. See [device management](docs/POTTER_DEVICE_MANAGEMENT.md).

</details>

## Run locally

Use the Firebase emulators for development. You need **Node.js 24.x** for the API, **Node.js 22.x** for both frontends, **npm** and **Java 21 or newer** for the emulators. Use a Node version manager to switch versions between terminals.

### 1. Configure a local environment

From the repository root, copy the example files on a fresh checkout. If you already have local configuration, preserve it and check the target project before running any seed commands.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path web/.env.local)) { Copy-Item web/.env.example web/.env.local }
if (!(Test-Path admin/.env.local)) { Copy-Item admin/.env.example admin/.env.local }
```

Set these values in `backend/.env`. Leave production credentials and the storage bucket unset.

```dotenv
NODE_ENV=development
PORT=4000
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
FIREBASE_PROJECT_ID=demo-pottery
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
```

The local launcher starts all three emulator services. The API requires all three host settings to prevent a mixed local and production configuration.

Use the following **emulator-only** values in both `web/.env.local` and `admin/.env.local`.

```dotenv
VITE_API_URL=http://localhost:4000/api
VITE_FIREBASE_PROJECT_ID=demo-pottery
VITE_FIREBASE_API_KEY=emulator-only
VITE_FIREBASE_AUTH_DOMAIN=demo-pottery.firebaseapp.com
VITE_FIREBASE_APP_ID=emulator-only
VITE_USE_FIREBASE_EMULATORS=true
VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
```

For optional AI generation, configure `GEMINI_API_KEY` in the backend environment only. Manual listing entry and catalogue retrieval work without it.

### 2. Start the applications

Open four terminals at the repository root. Start the emulators first and wait until they are ready. Run each command in its listed working directory.

| Terminal | Directory | Commands in order |
| --- | --- | --- |
| 1 · Firebase emulators | `backend/` | `npm ci` → `npm run emulators` |
| 2 · API | `backend/` | `npm run check:firebase` → `npm run dev` |
| 3 · Storefront | `web/` | `npm ci` → `npm run dev` |
| 4 · Dashboard | `admin/` | `npm ci` → `npm run dev` |

Check [API readiness](http://localhost:4000/api/health/ready) and open the [local shop](http://localhost:5173/shop). The development emulators persist data in `backend/emulator-data/` on normal shutdown.

### 3. Add sample data and configure access

In another terminal, run these commands **only with the local emulators configured**. The image script writes to the database selected by the backend environment.

```powershell
cd backend
npm run seed:demo
npm run seed:images
```

- **Admin access** — Follow the [administrator setup guide](docs/ADMIN_AUTH.md). Only a trusted operator can grant an admin role.
- **Potter access** — Link a Firebase Auth user to an active potter using the [photo submission guide](docs/POTTER_PHOTOS.md). Registering a potter alone does not grant sign-in access.
- **Camera access** — Open [the local potter app](http://localhost:5173/potter) on the development machine. Use HTTPS when opening the app from a phone over the network and grant camera permission.

## Tests and builds

Run the commands from the indicated directory. Stop the development emulators before starting the integration suite so that the test runner can use its own clean instance.

| Directory | Unit tests | Integration tests or production build |
| --- | --- | --- |
| `backend/` | `npm test` | `npm run test:emulator` |
| `web/` | `npm test` | `npm run build` |
| `admin/` | `npm test` | `npm run build` |

## Deployment and security

The API, storefront and dashboard run as separate Vercel Hobby projects. The backend exposes [health](https://mati-api-zeta.vercel.app/api/health) and [Firebase readiness](https://mati-api-zeta.vercel.app/api/health/ready) endpoints.

- Keep Firebase service credentials and the Gemini key on the server. All `VITE_*` values are public.
- Set `CORS_ORIGINS` to the trusted frontend origins and register the frontend domains in Firebase Authentication.
- Keep emulator settings, demo mode, local credentials and private tracking links out of production builds and version control.

See [Firebase setup](docs/FIREBASE_SETUP.md), [Vercel deployment](docs/DEPLOYMENT.md) and the [documentation index](docs/README.md). Earlier design documents describe the original hardware proposal.

## Team Shinigami

| Member | Role |
| --- | --- |
| Jerin Nusrat | Full-Stack Developer |
| Md Alamin Ali | Backend Developer |
| Efaz Ahmed Bhuiyan | AI Engineer |
| Reazul Akter Zishan | Team Member |
| Miftahul Jannat Mifta | Team Member |

**Mentor** · Pial Hasan
