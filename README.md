# Store Counter

A simple phone and tablet app for a small medical store:

- **Today**: record each sale in a few taps. The list starts fresh every morning (old sales are kept for reports).
- **Not in stock**: record customers who asked for something you did not have.
- **Orders**: those customers stay listed until the medicine arrives and is collected.
- **Wholesaler visit**: during the daily visit, record what was bought (and its rate), what they did not have, and one short question a day.
- **Money missed**: profit lost on turned-away customers, return on cost, and which medicines to stock.
- **Area trends**: what wholesalers say is selling, short or rising in the area.

It runs in the phone's browser and can be installed on the home screen like an app.
Data goes to a Postgres database on Supabase. Entries made without internet wait on the phone and are sent later.

---

## Go live (about 30 minutes, free plans)

### 1. Database: Supabase

1. Sign up at <https://supabase.com> → **New project**.
   Region: **Mumbai (ap-south-1)**. Save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste everything from [`supabase/schema.sql`](supabase/schema.sql), press **Run**.
   You should see 7 tables under **Table Editor**.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
   (Only the account you create next can use the app.)
4. **Authentication → Users → Add user → Create new user**: your dad's email and a password.
   Tick **Auto Confirm User**.
5. **Project Settings → API Keys**: copy the **Project URL** and the **publishable key** (called the *anon public* key on older projects).
   Never use the *secret* / *service_role* key in this app.

### 2. Website: Vercel

Using the Vercel CLI from this folder:

```bash
npm install
vercel link                                   # sign in, create the project
vercel env add VITE_SUPABASE_URL production   # paste the Project URL
vercel env add VITE_SUPABASE_KEY production   # paste the publishable key
vercel --prod                                 # prints the live https:// address
```

Or push this folder to a **private** GitHub repo, import it at <https://vercel.com/new>, add the same two
environment variables, and press Deploy. Vercel detects Vite by itself (build `npm run build`, output `dist`).

### 3. On your dad's phone

1. Open the Vercel address in **Chrome**.
2. Menu (⋮) → **Add to Home screen** / **Install app**.
3. Open it from the home screen and sign in once. It stays signed in.
4. **Settings** (gear, top right) → set the shop name.

### Before the first day

- Add the 20–30 medicines he sells most (Settings, or straight from **Sell**). Selling price is enough to start;
  the buying price fills in by itself from wholesaler visits.
- Add the wholesalers he visits (from **Wholesaler visit**).
- Settings → **Download backup** once a week, until you set up something better.

---

## Run on your computer

```bash
npm install
npm run dev        # http://localhost:5173 (also shown with your Wi-Fi address for a phone)
npm test           # calculation tests
npm run build      # production build in dist/
```

Without `.env.local` it runs in **"this device only"** mode: data stays in that browser.
Settings → **Load sample data** fills every screen with made-up data. Copy `.env.example` to `.env.local`
to use your Supabase database locally.

## How the numbers work

- **Profit missed** = units asked for and not collected × (selling price − buying price), last 30 days.
- **Return on cost** = (selling price − buying price) ÷ buying price.
- **If lost for a year**: for medicines marked *long-term*, profit missed × 12, because that customer buys every month.
- **Stock it**: asked for 4+ times in 30 days **and** (return ≥ 20% **or** long-term). Change in `src/lib/calc.ts`.
- **Area trends**: ranked by how many *different* wholesalers mentioned a medicine.

## Not in this first version

- GST invoices / printed bills, stock counts and expiry tracking.
- Hindi labels. All text is in the screen files, so translating is a contained job.
- More than one user or shop. Every signed-in user sees the same data.
- Automatic backups. On Supabase's free plan, use Settings → Download backup.
- Supabase free projects pause after 7 days with no use. Daily use keeps it awake.

## Project layout

```
supabase/schema.sql      tables + access rules (run once)
src/lib/db.ts            database access, offline outbox, "this device only" fallback
src/lib/store.tsx        app state and every action (sell, order, visit…)
src/lib/calc.ts          money missed, area trends, shopping list (tested in calc.test.ts)
src/screens/*.tsx        Today, Orders, Visit, Money, Area, Settings
src/styles.css           the whole look: one colour, white surfaces, 48px touch targets
```
