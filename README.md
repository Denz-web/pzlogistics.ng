# PZ Logistics — Website + Order Backend

A full website for PZ Logistics: a marketing homepage with your logo, and a
"book a shipment" form that customers fill in three steps. When a customer
submits it, the backend saves the order and emails you (or your ops inbox)
every detail — customer contact info, pickup/delivery, cargo details — plus
gives the customer a tracking number instantly.

## What's inside

```
pz-logistics/
├── frontend/            the website customers see
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   └── assets/logo.jpg
├── backend/              the server that receives + emails orders
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   └── orders/           orders.json is created here automatically
└── README.md
```

The backend also serves the frontend, so once it's running, one URL serves
the whole site — you don't need to host them separately.

## 1. Install and configure

You'll need [Node.js](https://nodejs.org) 18+ installed.

```bash
cd pz-logistics/backend
npm install
cp .env.example .env
```

Open `.env` and fill in:

- **SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS** — your email provider's
  sending credentials. The easiest option is a Gmail account with an
  [App Password](https://myaccount.google.com/apppasswords) (regular Gmail
  passwords won't work here). For higher volume, a transactional email
  service like SendGrid, Mailgun, or Postmark works the same way — they all
  give you an SMTP host/user/pass.
- **NOTIFY_EMAIL** — the inbox that should receive every order. This can be
  your own business email.
- **ADMIN_KEY** — make up a long random string. It lets you view all orders
  at `/api/orders?key=YOUR_ADMIN_KEY` without exposing them publicly.

## 2. Run it

```bash
npm start
```

Visit `http://localhost:3000` — that's your live site. Fill out the "Book a
shipment" form yourself once to confirm the email arrives.

## 3. Put it online

Any Node-friendly host works. The simplest options:

- **Render** or **Railway** — connect your GitHub repo, set the same
  environment variables from `.env` in their dashboard, and deploy. They'll
  run `npm start` automatically and give you a public URL.
- **A VPS** (DigitalOcean, Linode, etc.) — copy the `pz-logistics` folder up,
  run `npm install && npm start` (ideally under a process manager like
  `pm2` so it restarts if the server reboots), and point your domain at it.

Once it's live, buy your domain (e.g. `pzlogistics.com`) and point its DNS at
wherever you deployed. Update the `dispatch@pzlogistics.com` placeholder in
`index.html`'s footer to your real address.

## How the order flow works

1. A customer fills the manifest in four short steps: **Route → Cargo →
   Contact → Review**, with inline validation so nothing incomplete gets
   submitted.
2. On submit, the browser generates a tracking number (e.g. `PZ-482913`) and
   sends the full order to `POST /api/orders`.
3. The backend:
   - Saves the order to `backend/orders/orders.json` (so nothing is ever
     lost, even if email delivery hiccups).
   - Emails the complete order details to `NOTIFY_EMAIL`.
   - Returns the tracking number back to the customer.
4. The customer sees a confirmation screen with their tracking number and can
   look it up anytime on the "Track your shipment" section
   (`GET /api/orders/:trackingNumber`).

## Extending it later

- **Swap JSON for a real database** (Postgres, MongoDB) once order volume
  grows — only the `readOrders`/`writeOrders` functions in `server.js` need
  to change.
- **Live tracking statuses** — right now every order starts as "Received."
  Add an admin page or connect your dispatch software to update `status` in
  the same data store, and the tracking lookup will reflect it automatically.
- **SMS notifications** — Twilio can be added the same way Nodemailer is,
  right in the `POST /api/orders` handler.
