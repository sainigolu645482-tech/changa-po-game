# CHANGA PO – Online Multiplayer Setup (Cloud Firestore – Starter Tier)

CHANGA PO online multiplayer runs 100% on **Cloud Firestore** + **Firebase Authentication** + `/api/multiplayer/roll` (express + Netlify Functions).
It does **NOT** require Firebase Realtime Database (`VITE_FIREBASE_DATABASE_URL`) or `FIREBASE_DATABASE_SECRET`, and reuses `firebase-applet-config.json` automatically.

Offline / local pass-and-play mode always works with zero backend setup.

---

## Kya Firestore Enable Karna Hai? (Setup Check)

- **Cloud Firestore**: Project `lithe-freehold-wk4jk` (`ai-studio-changapo-d3c82579-a6cc-4493-8448-ca1a19e65614`) pehle se provisioned hai aur `firestore.rules` deploy ho chuki hain — aapko alag se Firestore database ya koi extra secret banane ki zaroorat **nahi** hai.
- **Player Login (Choose any one)**:
  1. **Google Login (Already Enabled)**: Starter Tier me Google Sign-In pehle se chalu rehta hai. Lobby screen par **"Google se Sign-In Karein"** dabakar turant online khel sakte hain.
  2. **Anonymous / Guest Login (Optional)**: Agar aap bina Google popup ke Guest play chahte hain, to:
     - Firebase Console (`lithe-freehold-wk4jk`) kholein
     - **Build → Authentication → Sign-in method** me jayein
     - **Anonymous** par click karke **Enable → Save** karein.

---

## Firestore Free Quota Protection

- Active match me sirf **1 single document listener (`onSnapshot` on `/rooms/{roomCode}`)** chalta hai — koi polling loop nahi hai.
- Dice rolls aur token moves atomic **Firestore Transactions (`runTransaction`)** + `firestore.rules` se verify hote hain taaki out-of-turn ya duplicate moves block rahen.

---

## Netlify Deployment

`netlify.toml` me `firebase-applet-config.json` function bundle me included hai (`[functions] included_files`), isliye Netlify par deploy karne ke liye bhi koi extra secret add karne ki zaroorat nahi hai:

- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **Serverless API**: `/api/*` → `/.netlify/functions/api/:splat`
