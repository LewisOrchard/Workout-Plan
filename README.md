# Workout Log

A personal workout logger with your push/pull/legs/accessories plan built
in. Log a set on your phone at the gym, see it show up on your laptop at
home — no build step, just a static site backed by a free Firebase project.

## Features

- "Today's Plan" tabs (Push/Pull/Legs/Accessories) pre-loaded with your
  exercises and target sets/reps. Tap **Log set** to open a quick panel with
  kilos and reps (− / + buttons, prefilled from your last set) and **DS**
  (drop set) / **SS** (superset) toggles. Tap the exercise itself to see your
  previous 5 sessions of it, plus its form cue
- A **gym picker** beside Today's Plan (with **+ Add new gym…**). Every set is
  saved to the gym you've picked. Machine and cable exercises only use
  history from that gym, so a new gym starts fresh; free weights use every gym
- **Plan** (in the Menu): keep several plans and tap **Use** to switch
  between them. **+ New plan** starts a blank one where you name it and add
  your own days (Upper, Lower, Full body…); **Copy this plan** starts from
  the one you're editing. Edit any plan's name, days and exercises (sets,
  reps, a form cue), then Save. Plans are saved at `users/{uid}/plan/…` so
  every device uses them, and `plan/settings` remembers which one is in use.
  The original Push / Pull / Legs plan can't be deleted, and "Reset this day"
  puts its days back to `plan.js`. Free weight or machine is set on the
  Exercises page, not here
- The right day tab is pre-selected automatically based on what you last
  logged (e.g. logged Push yesterday → Pull is selected today), not a fixed
  weekday schedule — so it still works with rest days or an irregular
  routine. Switching tabs manually sticks for the rest of that day.
- A Start/Pause/Reset stopwatch at the top of the page, for timing rest or
  the whole session
- Log **one set at a time**: each set is its own row, so weights and reps
  can vary set to set. Today's sets show as chips under the exercise
  (e.g. "1. 20kg×9 DS"); tap one to edit or delete it
- **+ Log a different exercise** for anything not in the plan
- **Challenges** (e.g. a 30-day arms challenge): set one up from the
  header **Menu** with a name, length, start date and groups of exercises
  (e.g. Bicep, Tricep). Switched on, it sits at the top of Today's Plan with
  a dropdown per group, a progress square per day and your streak; a day
  counts once every group has a set. Show, hide, edit or delete challenges
  from the Menu
- **History** at a glance: one row per workout day showing the workout type,
  gym, and how many exercises went up ▲, down ▼ or stayed the same = versus
  the previous session. Tap a day to open a table with one row per exercise,
  a "vs last" column (your previous best set and its date), and one column
  per set. Machine exercises are only compared
  with the same machine at the same gym (sets with no machine named compare
  with each other). The
  10 most recent days show first; "Show more days" loads older ones.
- Tap any set in the History table to edit or delete it
- **Exercise Progress**: pick an exercise to see a personal best, your last
  session, a chart of your best set per session over time, and a session ×
  set comparison table (one row per session, one column per set, just like a
  typical workout spreadsheet) — a much faster way to check "how much was I
  lifting on this a month ago" than scrolling through History once it gets
  long. A "Compare" filter lets you scope all of this to one gym — machine
  and cable exercises default to comparing within your current gym only
  (different equipment isn't comparable between gyms), while free weights
  default to comparing across every gym. Always overridable by hand.
- **Challenge reminders**: edit a challenge and tap **+ Add a reminder** to
  change the target part-way, e.g. after 1 week, 3 sets of each exercise, with
  an optional note. The challenge card shows it the day before, on the day and
  from then on, and a day only ticks off once every group has that many sets.
  Days before you added the reminder keep their ticks
- **Machines at a gym**: when a gym has more than one machine for the same
  exercise (say three tricep extension machines), the set panel shows a
  "Which machine?" row for machine exercises. Name each machine once with
  **+ Add machine**; every set remembers its machine, "Last time" and the
  weight are filled in from that machine, your history shows which one you
  used, and Exercise Progress can filter to one machine. Names are saved per
  gym and exercise at `users/{uid}/plan/equipment` (`gymMachines`), and
  "Rename or remove" changes them on your logged sets too
- **Exercises** (Menu → Exercises): every exercise you've logged or planned,
  with set counts. Tick **Free weight** for dumbbells, barbells and bodyweight
  so their history counts at every gym; leave it off for machines and cables.
  **Suggested duplicates** sit at the top: names with the same words in a
  different form ("Lat Pulldown" / "Lat Pull Down"), likely typos, and near
  matches. Tap **Keep** on the name you want and the other one's sets, plan
  entries and challenge picks move to it, or hide the suggestion with "Not
  the same". Sort A to Z, Z to A, by most sets or recently done, and group by
  muscle (guessed from the name, changeable under "Category / merge"), plan
  day, or not at all. Ticks, categories and hidden suggestions are saved at
  `users/{uid}/plan/equipment` (`exercises.js`).
- **Week and month in review**: a tap-through story, like Spotify Wrapped,
  covering your progress on each lift, total weight lifted (shown in
  elephants), which days you trained and your standout sets. A gold banner
  appears at the top of the app when one is ready: on Sunday for that week,
  and on the last day of a month (and the first week of the next) for that
  month. Open it or tap × to clear it. Menu → Reviews reopens any recent week
  or month. Built from your own sets in the browser, so nothing extra is
  stored (`review.js`).
- Signed-in accounts, synced in real time across every device via Firestore
- **Works offline**: sets you log with no signal are saved on the phone
  straight away and upload by themselves when signal comes back, even if the
  app was closed in between (Firestore offline storage). `sw.js` keeps the
  app's files on the phone so it opens with no signal too. A bar at the top
  says when you're offline or sets are still syncing
- A **Backup** card at the bottom: export your log to a JSON file, import it
  back later, or remove everything that came from a particular import file

## Setup (one-time)

The app is static (just HTML/CSS/JS), but it needs a free
[Firebase](https://firebase.google.com/) project to store your data and
sync it between devices.

### 1. Create a Firebase project

1. Go to the [Firebase console](https://console.firebase.google.com/) and
   create a new project (Google Analytics is not needed — you can skip it).
2. In your new project, click the **Web** icon (`</>`) to register a web
   app. Give it any nickname. You don't need Firebase Hosting.
3. Firebase will show you a `firebaseConfig` object. Copy it.
4. Open `firebase-config.js` in this repo and paste your values in, replacing
   the placeholders. These values are safe to commit — they identify your
   project, not secrets; access is controlled by the rules below.

### 2. Enable email/password sign-in

1. In the Firebase console, go to **Build → Authentication → Get started**.
2. Under **Sign-in method**, enable **Email/Password**.

### 3. Create the Firestore database

1. Go to **Build → Firestore Database → Create database**.
2. Choose any nearby region, and start in **production mode**.
3. Once created, go to the **Rules** tab and replace the rules with:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/{collection}/{docId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```

   This makes sure only your signed-in account can read or write your own
   data (your logged sets and your challenges).

### 4. Commit and host it

1. Commit your `firebase-config.js` changes and push.
2. In this repo's GitHub settings, enable **Pages** for the `main` branch
   (root).
3. Open the published `https://<you>.github.io/<repo>/` URL.

### 5. Create your account

The first time you open the app (on your phone or laptop, doesn't matter
which), click **Create account** and set an email + password. Then sign in
with that *same* email and password on your other device — your log syncs
automatically between them from then on.

If `firebase-config.js` still has placeholder values, the app will show a
"Setup required" screen instead of the sign-in form.

## Data & backups

Your entries are stored in Firestore under your account, so they're
available on any device you sign into. Use the **Export** button
occasionally to download a JSON backup anyway — cheap insurance, and handy
if you ever want to move to a different backend. **Import** merges entries
in, so it's safe to re-run.

## Releasing an update

A home screen copy of the app can keep running an old version, so it
checks `version.json` whenever it opens and shows a "New version available"
bar. With each change, bump the version (e.g. `2026-12-12.1`) in all three
places so phones pick it up:

- `version.json`
- `APP_VERSION` at the top of `app.js`
- `VERSION` at the top of `sw.js`
- the `?v=` on every local file in `index.html`

For example: `sed -i 's/OLD/NEW/g' index.html app.js version.json sw.js`

The Menu also has a **Reload app** button that always loads the latest files.
