# InnoLab Firebase Setup Guide (Free Spark Plan)

Follow these steps once to connect InnoLab to your Firebase project. No paid Blaze plan, Cloud Functions, or service-account keys are required.

---

## 1. Create a Firebase Project
1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Enter a project name (e.g., `innolab-attendance`) and complete creation (Google Analytics is optional).

---

## 2. Enable Email/Password Authentication
1. In the left sidebar, open **Build → Authentication** and click **Get started**.
2. Under the **Sign-in method** tab, select **Email/Password**, enable the first toggle (**Email/Password**), and click **Save**.
   - Leave **Email link (passwordless sign-in)** disabled.

---

## 3. Create Cloud Firestore Database
1. In the left sidebar, open **Build → Firestore Database** and click **Create database**.
2. Choose **Standard edition** and select the region **`asia-south1` (Mumbai)** for lowest latency in India.
3. Start in **Production mode** (we will deploy `firestore.rules` in step 6) and click **Create**.

---

## 4. Register the Web App & Set Environment Variables
1. Go to **Project Overview → Project settings** (gear icon) → **Your apps** → click the **`</>` (Web)** icon.
2. Register the app (e.g., `InnoLab Web`) without Firebase Hosting, and copy the `firebaseConfig` values.
3. Copy `.env.example` to `.env` (or set these in AI Studio / your hosting **Environment Variables**):

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

4. Restart or republish the app so Vite picks up the `VITE_FIREBASE_*` variables.

---

## 5. Add Authorized Domains (Required for Dev & Shared URLs)
1. Go to **Authentication → Settings → Authorized domains**.
2. Ensure `localhost` is listed for local development.
3. Add **both** your AI Studio preview/dev host domain and your published/shared app URL domain (for example `*.run.app` or your exact hostname without `https://`).

---

## 6. Deploy Security Rules & Composite Indexes
From the project root where `firebase.json`, `firestore.rules`, and `firestore.indexes.json` live:

```bash
npm install -g firebase-tools
firebase login
firebase use <your-project-id>
firebase deploy --only firestore
```

*(Alternatively, you can paste `firestore.rules` into **Firestore Database → Rules** and create the two composite indexes for `attendance`: `(logDate ASC, checkIn DESC)` and `(studentId ASC, checkIn DESC)` under **Firestore Database → Indexes**.)*

---

## 7. Create Your First Staff / Admin Account
Staff accounts are never self-signed-up in the app—they are provisioned in the Firebase Console:

1. Open **Authentication → Users** → **Add user** and enter your admin email and a strong password.
2. Copy the newly created user's **User UID**.
3. Open **Firestore Database → Data** → **Start collection** with Collection ID **`staff`**.
4. Set the **Document ID** to the exact **User UID** you copied.
5. Add these fields to the `staff/{uid}` document:
   - `role` (string): `"admin"` (or `"incharge"`)
   - `name` (string): `"Lab Administrator"`
   - `email` (string): `"your-admin@college.edu"` (lowercase)
6. Click **Save**.

---

## 8. First Admin Login (Seeds Default Lab Config & Coordinates)
1. Open the app at `/admin/login` and sign in with your new admin email and password.
2. On first sign-in, InnoLab automatically seeds `settings/lab`, `sections` (`robotics`, `drone`, `ai`), and `timeSlots` in Firestore if they do not exist yet.
3. Open **Admin → Lab Settings** (`/admin/settings`) and set your real lab **Latitude**, **Longitude**, and **Allowed Radius (metres)** for GPS geofencing, then click **Save Settings**.

---

## Legacy Student Accounts
If any students previously registered in the older SQLite build before this Firebase migration, their accounts will not exist in Firebase Auth yet. They simply register once at `/register` with their email, phone, and password to activate their Firebase account.
