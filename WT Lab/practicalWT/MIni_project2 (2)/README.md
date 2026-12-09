# Faculty Leave Management System (FLMS)

A ready-to-run Web Technology mini project — a complete faculty leave portal built with
**vanilla HTML, CSS and JavaScript**. No build step, no framework, no dependencies, no network access.

---

## Run it

1. Download or copy this folder.
2. Double-click **`index.html`**, or open it in Chrome / Edge / Firefox.
3. Sign in with one of the demo accounts:

   | Role    | Email                  | Password   |
   | ------- | ---------------------- | ---------- |
   | Faculty | `faculty@gcek.ac.in`   | `123456`   |
   | Admin   | `admin@gcek.ac.in`     | `admin123` |

The login screen also has one-click **demo buttons** that fill the credentials for you.

> Everything runs from `file://`, so there is nothing to install. Use **Settings → Reset demo data**
> in the sidebar to restore the original seed data at any time.

---

## Features

### Faculty

- **Dashboard** — live counters (total / approved / pending / rejected), leave-type balance rings,
  an 8-month trend bar chart, a request-type donut chart, a recent-requests list and an activity feed.
- **Apply for leave** — type, date range and reason, with client-side validation that blocks
  invalid ranges, past dates and over-entitlement requests.
- **Leave history** — sortable table, live search, status filter chips and per-type filtering.
  Pending requests can be cancelled directly from the table or from the detail modal.
- **Leave calendar** — month grid with the current month highlighted, leave-type colour key,
  and prev / next / today navigation.
- **Profile** — an editable profile (name, employee ID, department, designation, email, phone,
  joining date and cabin address) plus a live entitlement breakdown showing used vs. remaining days
  for all five leave types.
- **Notifications** — bell panel with unread markers, a mark-all-read action and relative timestamps.
- **Command palette** (`Ctrl`/`⌘` + `K`) — search pages, actions and leave requests by name.
- **Keyboard shortcuts** — `D` dashboard, `A` apply, `L` leaves, `C` calendar, `T` dark mode,
  `Ctrl`/`⌘` + `K` command palette, `Esc` closes dialogs and the palette.

### Admin

- **Overview** — total faculty, pending request count and who is away today.
- **Approval queue** — every pending request with the faculty member's department, single
  approve/reject actions, and an **Approve all shown** bulk control that asks for confirmation first.
- **Who is away** — the faculty currently on leave, as a card grid.
- **Requests by department** — an all-time bar chart comparing departments.
- **Command palette** — `Ctrl`/`⌘` + `K` also offers "Open admin panel".

### Everywhere

- **CSV export** — the leaves page exports the currently filtered and searched table as
  `flms-leaves-<date>.csv`, with the reason column correctly quoted.
- **Print** — a print button on the leaves page and in the profile, backed by a print stylesheet.
- **Dark mode** that follows the system preference until you override it, and persists your choice.
- **Toasts** for every success, warning and error.
- **Confetti** on approval and on a successful leave application.
- **Fully responsive** — sidebar collapses to an off-canvas drawer on small screens.
- **Accessibility** — semantic landmarks, `aria-*` attributes, keyboard-dismissible dialogs,
  visible focus rings and correct form labelling.

---

## Project structure

```
.
├── index.html        markup for every page (login + 6 app pages) and the inline SVG icon sprite
├── style.css         design tokens, layout, components, dark theme, print styles
├── script.js         data layer, domain logic, rendering, routing, event wiring
├── tests.html        287-assertion in-browser test suite
├── assets/           logo, favicon, campus illustration, avatars, empty + celebration SVGs
└── README.md
```

### `script.js` is organised in sections

| Section    | Contents                                                          |
| ---------- | ----------------------------------------------------------------- |
| §1         | Constants, seeds, demo accounts, entitlements                     |
| §2         | `Store` — `localStorage` read / write / reset                     |
| §3         | `Domain` — pure, side-effect-free business logic (see below)      |
| §4         | Formatting helpers (`fmtDate`, `relTime`, `dayCount`)             |
| §5         | Rendering functions, one per view                                 |
| §6         | Modal, toast, confetti and command-palette controllers             |
| §7         | Auth, routing and global event delegation                          |

`Domain` is deliberately pure and exported on `window.FLMS` so it can be unit-tested without a DOM.

---

## Data model

```js
Leave = {
  id:     101,                 // unique number
  fid:    'F001',              // faculty id
  type:   'Earned Leave',      // one of the five types below
  from:   '2026-05-13',        // ISO date, inclusive
  to:     '2026-05-16',        // ISO date, inclusive
  days:   4,                   // dayCount(from, to)
  reason: 'Family function',
  status: 'Approved',          // Approved | Pending | Rejected
  applied:'2026-05-02',        // ISO date the request was made
  decided: '2026-05-04'        // ISO date it was decided; absent while Pending
}

Faculty = { id, name, email, dept, desig, phone, address, joined, empId, avatar }
```

The seed ships 6 faculty and 23 leave requests; Robin (`F001`) owns 13 of them, split
`8 Approved / 3 Pending / 2 Rejected`.

### Leave types and entitlements

| Type              | Code | Quota (days) | Colour    |
| ----------------- | ---- | ------------ | --------- |
| Casual Leave      | CL   | 10           | `#6366f1` |
| Sick Leave        | SL   | 8            | `#f43f5e` |
| Earned Leave      | EL   | 12           | `#10b981` |
| Emergency Leave   | EM   | 5            | `#f59e0b` |
| Special Leave     | SP   | 3            | `#0ea5e9` |

`dayCount(from, to)` counts **calendar** days and is **inclusive** of both endpoints, so a
1 Jan → 1 Jan request is 1 day and a Mon → Fri request is 5 days. Weekends and holidays are not
excluded. Reversed ranges clamp to `0`, and `Domain.validate()` rejects them before they can be saved.

---

## Tests

Open **`tests.html`** in a browser. It runs 287 assertions in 8 groups and reports pass/fail with
the expected and actual values for every failure.

| Group                          | Tests | Covers                                                       |
| ------------------------------ | ----- | ------------------------------------------------------------ |
| Date & formatting helpers      | 14    | `dayCount` boundaries, `fmtDate`, `relTime`                  |
| Entitlement & balance engine   | 19    | quotas, carry-over-free balances, per-type aggregates         |
| Counting & analytics           | 25    | status counts, type breakdown, 8-month trend window           |
| Search, sort & validation      | 34    | search matching, descending sorts, `validate()` messages      |
| Permissions & presentation     | 16    | role capabilities, badge/tag markup                          |
| HTML escaping                  | 17    | injection attempts in every user-controlled render path       |
| Store & seed integrity         | 25    | persistence, reset, referential integrity of the seed        |
| Live DOM integration           | 137   | real sign-in, routing, charts, calendar, admin workflow, CSV  |

The integration group loads `index.html` in a same-origin iframe and drives the real UI — clicking
the demo buttons, navigating by nav item, cancelling a request, approving from the admin queue and
logging out.

### Running the suite from the command line

The integration group needs same-origin file access to load `index.html` in an iframe:

```bash
google-chrome --headless=new --no-sandbox --disable-gpu \
  --allow-file-access-from-files --virtual-time-budget=90000 \
  --dump-dom "file://$PWD/tests.html" | grep -o 'id="verdict"[^>]*>[^<]*'
```

Expected output: `All 287 tests passed`.

---

## How state is stored

| Key            | Contents                                     |
| -------------- | -------------------------------------------- |
| `flms.v2`      | all leave records, faculty list, profile, theme |
| `flmsUser`     | the id of the signed-in user (`F001` / `admin`) |

Both live in `localStorage`, so data survives a refresh and is private to that browser profile.
**Reset demo data** in the sidebar clears `flms.v2` and reloads.

---

## Notes and limitations

This is a **frontend-only demonstration project**.

- There is no server, database or authentication layer — the demo credentials are checked in
  `ACCOUNTS` inside `script.js` and the session is a `localStorage` key. Do **not** use it as a
  template for real credentials.
- Any user can open the developer console and edit `localStorage`; the app reads the store back on
  every render, so hand-edited data is honoured. Input that is not in the expected shape falls back
  to the default type and status rather than breaking a page.
- All rendering goes through escaped text or fixed lookup maps, so a leave reason or a status
  string cannot inject markup — the status class in particular is chosen from a fixed map rather
  than interpolated. This is verified by the escaping test group.
- The seed defines 6 faculty but ships 5 distinct avatar illustrations, so Meera Joshi reuses
  `avatar-kavita.svg`. Drop a sixth file into `assets/` and point her `avatar` at it to fix that.
- Adding a backend later means replacing `Store.read()` / `Store.write()` with `fetch` calls —
  the rest of the app only ever goes through that one module.
