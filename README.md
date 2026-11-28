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
| 🔒 **Private membership** | A group is only visible to its invited members (by email or phone) |

---

## 🚀 Live Demo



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

### 3. Configure authentication (No Twilio or SMS provider needed)

1. In Supabase, open **Authentication → Providers → Email** and ensure Email is enabled.
2. (Recommended) Turn off **Confirm email** in **Authentication → Providers → Email** so users can sign in immediately after creating an account without waiting for email verification links.
3. Save the settings. **No Twilio, SMTP, or SMS provider setup is required.**

Users can create an account with their **Full Name**, **Email or Phone number** (e.g. `user@example.com` or `9876543210` / `+919876543210`), and **Password**. Later, they can sign in anytime using their chosen Email or Phone and Password.

> **Upgrading from the previous schema?**  
> If you already ran an earlier schema, run [`supabase/migrations/20261128_email_or_phone_auth.sql`](supabase/migrations/20261128_email_or_phone_auth.sql) in the Supabase SQL Editor to allow email or phone identifiers for group members.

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
3. Create a group. Your current signed-in name and email/phone will automatically be pre-filled as the first member.
4. Add an expense, then open the app on a second browser or device and sign in with an invited email/phone and password.
5. Confirm that the group and the new expense appear without a refresh.

### How members join a group

When creating a group or adding a member, enter the email address or mobile number that person will use to sign in. Tell them to open the deployed app and sign up or sign in with that exact email or mobile number. The app then automatically links their account to the group and enables live sync.

| Who | Permissions |
| --- | --- |
| Group owner | Rename or delete the group; add or remove members; manage expenses, advances, and settlements |
| Group member | View the group; add, edit, or delete expenses, advances, and settlement statuses |

### Troubleshooting

- **“Cloud sync needs configuration”** — one or both `VITE_SUPABASE_*` variables are missing, misspelled, or the site was not redeployed after adding them.
- **An invited person cannot see the group** — make sure they signed in with the same email address or mobile number entered for them in the group.
- **“Invalid login credentials”** — double-check the email/phone and password entered. If signing up for the first time, switch to the "Create Account" tab.
- **Updates do not appear live** — ensure the complete schema script ran successfully; it enables the Supabase Realtime publication.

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
