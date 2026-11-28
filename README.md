<div align="center">

<h1>💸 SplitKaro</h1>

<p><strong>Split trip & event expenses with friends — fairly, clearly, instantly.</strong></p>

[![Netlify Status](https://api.netlify.com/api/v1/badges/YOUR_BADGE_ID/deploy-status)](https://app.netlify.com)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

</div>

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🏕️ **Groups** | Create groups for any trip or event, pick an emoji icon, add members |
| 💰 **Advance Payments** | Record money someone paid upfront before the trip starts |
| 🧾 **Expenses** | Log expenses with category, payer, and custom split |
| 📊 **Smart Balances** | Automatically calculates who owes whom |
| 🔁 **Minimum Settlements** | Greedy algorithm minimizes the number of transactions to settle up |
| 📋 **Receipt** | Full printable receipt with per-member breakdown |
| 📤 **Share via WhatsApp** | Send the receipt directly to your group chat |
| 📱 **Native Share** | Use your device's share sheet (SMS, Telegram, Email…) |
| ☁️ **Shared cloud groups** | Sign in from any device and see expense changes live |
| 🔒 **Private membership** | A group is only visible to its invited mobile numbers |

---

## 🚀 Live Demo

👉 **[splitkaro.netlify.app](https://splitkaro.netlify.app)** *(update this link after deploying)*

---

## 🖥️ Tech Stack

- **[React 18](https://react.dev/)** — UI library
- **[TypeScript](https://www.typescriptlang.org/)** — Type safety
- **[Vite 8](https://vitejs.dev/)** — Lightning-fast build tool
- **[Tailwind CSS v4](https://tailwindcss.com/)** — Utility-first styling
- **[Zustand](https://zustand-demo.pmnd.rs/)** — Client-side state management
- **[Supabase](https://supabase.com/)** — authentication, Postgres data store, row-level security, and realtime sync
- **[React Router v6](https://reactrouter.com/)** — Client-side routing
- **[Lucide React](https://lucide.dev/)** — Icons
- **[date-fns](https://date-fns.org/)** — Date formatting

---

## 📁 Project Structure

```
SplitKaro/
├── public/
│   └── _redirects              # Netlify SPA routing fix
├── src/
│   ├── components/
│   │   ├── Avatar.tsx          # Member avatar with colour + initials
│   │   └── Navbar.tsx          # Top navigation bar
│   ├── pages/
│   │   ├── Home.tsx            # Groups list / landing page
│   │   ├── CreateGroup.tsx     # Create a new group
│   │   ├── GroupDashboard.tsx  # Group detail — expenses, advances, balances tabs
│   │   ├── AddExpense.tsx      # Log an expense
│   │   ├── AddAdvance.tsx      # Record an advance payment
│   │   └── Receipt.tsx         # Printable + shareable receipt
│   ├── App.tsx                 # Route definitions
│   ├── store.ts                # Shared Supabase-backed state store
│   ├── types.ts                # TypeScript data models
│   └── utils.ts                # Balance calc, settlement algo, text receipt generator
├── netlify.toml                # Netlify build & redirect config
└── vite.config.ts              # Vite + Tailwind plugin config
```

---

## 🧮 How the Settlement Algorithm Works

SplitKaro uses a **greedy minimum-transaction algorithm**:

1. Calculate each member's **net balance** = `total paid in` − `share of expenses`
   - Positive → they are **owed** money
   - Negative → they **owe** money
2. Sort creditors (positive) and debtors (negative) by amount
3. Greedily match the largest debtor → largest creditor, record a payment, repeat
4. This minimises the total number of individual transactions needed

**Example:**
```
Rahul paid ₹6,000  share ₹2,000  →  net +₹4,000  (gets back)
Priya paid ₹0      share ₹2,000  →  net −₹2,000  (owes)
Amit  paid ₹0      share ₹2,000  →  net −₹2,000  (owes)

Settlements (only 2 transactions needed):
  Priya → Rahul : ₹2,000
  Amit  → Rahul : ₹2,000
```

---

## 🛠️ Local Development

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9

### Setup

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/splitkaro.git
cd splitkaro

# Install dependencies
npm install

# Copy .env.example to .env.local and add your Supabase project values

# Start the dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## ☁️ Enable shared, multi-device groups

Complete this once as the app administrator. It creates a private cloud database, so each member can sign in on their own phone or computer and see updates immediately.

### 1. Create the Supabase project

1. Create a project at [Supabase](https://supabase.com/dashboard).
2. Wait for the database to finish provisioning.
3. In **Project Settings → API**, copy the **Project URL** and the **anon public** key. Do not use or expose the `service_role` key in this app.

### 2. Create the database and its access rules

1. In the Supabase dashboard, open **SQL Editor → New query**.
2. Copy the complete contents of [`supabase/schema.sql`](supabase/schema.sql) into the query editor.
3. Click **Run** and confirm that it succeeds.

This creates the groups, members, expenses, advances, and settlement tables. It also enables row-level security: only people listed in a group can read or change that group’s financial data.

### 3. Configure mobile number and password sign-in

1. In Supabase, open **Authentication → Sign In / Providers → Phone** and enable the Phone provider.
2. Turn **Confirm phone** / **Enable phone confirmations** off.
3. Save the settings. No SMTP, Twilio, or SMS provider is needed for this no-verification flow.

Members create an account with their name, mobile number, and password. Use international E.164 format, for example `+919876543210`. Their mobile number is not verified, so this is appropriate only when you accept that someone could register a number they do not own.

### 4. Add the environment variables

For local development, create a `.env.local` file beside `package.json` with these values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_PUBLIC_KEY
```

For Netlify, open **Site configuration → Environment variables** and add the same two variables. Then trigger a new deployment. These are public browser configuration values; do not add a database password or Supabase `service_role` key.

### 5. Verify the setup

1. Open the deployed app in a private/incognito browser window.
2. Create an account and sign in.
3. Create a group. Include your current signed-in mobile number as one of the members.
4. Add an expense, then open the app on a second browser or device and sign in with an invited mobile number and its password.
5. Confirm that the group and the new expense appear without a refresh.

### How members join a group

When creating a group or adding a member, enter the mobile number that person will use to sign in, including its country code. Tell them to open the deployed app and create an account with that exact number. The app then automatically links their account to the group and enables live sync.

| Who | Permissions |
| --- | --- |
| Group owner | Rename or delete the group; add or remove members; manage expenses, advances, and settlements |
| Group member | View the group; add, edit, or delete expenses, advances, and settlement statuses |

### Troubleshooting

- **“Cloud sync needs configuration”** — one or both `VITE_SUPABASE_*` variables are missing, misspelled, or the site was not redeployed after adding them.
- **An invited person cannot see the group** — make sure they signed in with exactly the mobile number entered for them, including the same country code.
- **“Phone provider disabled”** — enable the Phone provider in Supabase Authentication → Sign In / Providers and save.
- **Confirmation link returns to the wrong page** — add the exact deployed domain under Supabase Authentication redirect URLs.
- **Updates do not appear live** — ensure the complete schema script ran successfully; it enables the Supabase Realtime publication.

> Existing groups saved with the earlier email-based schema cannot be safely auto-migrated, because they have no verified member mobile identities. If you ran the old schema but created no groups, run [`supabase/migrations/20261125_phone_auth.sql`](supabase/migrations/20261125_phone_auth.sql) once in the Supabase SQL Editor before using this version.

### Build for Production

```bash
npm run build
# Output is written to the dist/ folder
```

---

## ☁️ Deploy to Netlify

### Option 1 — Drag & Drop (fastest, no account setup)

1. Build the project: `npm run build`
2. Go to **[app.netlify.com](https://app.netlify.com)** → **Add new site** → **Deploy manually**
3. Drag and drop the `dist/` folder onto the page
4. 🎉 Your site is live instantly!

---

### Option 2 — Git Integration (recommended — auto-deploys on every push)

**Step 1 — Push to GitHub:**
```bash
git init
git add .
git commit -m "Initial commit 🚀"
git remote add origin https://github.com/YOUR_USERNAME/splitkaro.git
git push -u origin main
```

**Step 2 — Connect to Netlify:**
1. Go to **[app.netlify.com](https://app.netlify.com)** → **Add new site** → **Import from Git**
2. Authorise GitHub and select your `splitkaro` repository
3. Netlify auto-reads `netlify.toml` — no manual config needed:

| Setting | Value |
|---------|-------|
| Build command | `npm run build` |
| Publish directory | `dist` |

4. Click **Deploy site** ✅

> Every future `git push` to `main` will auto-redeploy your site.

---

### Option 3 — Netlify CLI

```bash
# Install the CLI globally
npm install -g netlify-cli

# Log in to your Netlify account
netlify login

# Build and deploy in one step
netlify deploy --prod --dir=dist
```

---

## 📤 Sharing Receipts

From the **Receipt** page you get three ways to send it to friends:

| Button | Action |
|--------|--------|
| 🟢 **WhatsApp** | Opens `wa.me` with the full receipt pre-filled — pick a contact or group |
| 🔵 **Share** | Opens your device's native share sheet (any app: SMS, Telegram, Email…) |
| 📋 **Copy** | Copies formatted plain text — paste it anywhere |

The shared message uses WhatsApp markdown (`*bold*`, `_italic_`) so it renders beautifully.

---

## 🗺️ Roadmap

- [x] Cloud sync across devices (Supabase)
- [x] Mobile-number group membership
- [ ] Multi-currency support
- [ ] Export receipt as PDF
- [ ] Dark mode

---

## 🤝 Contributing

Pull requests are welcome! For major changes please open an issue first.

---

## 📄 License

[MIT](LICENSE) © 2026 SplitKaro
