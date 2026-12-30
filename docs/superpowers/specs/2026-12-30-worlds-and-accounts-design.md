# Worlds, optional accounts and sharing

**Status:** approved 2026-12-30, for both Terra Altera and Terra Cognita.

Items marked **(call)** were settled by the author of this document, not in
conversation.

## Intent

People spend hours turning a map picture into a world. They should be able to
find it again, know what it is called, never lose it by accident, keep it
private, and show it to whom they choose.

Today a "project" is a save slot in the browser, while people think of the world
they imported. Most of the faults below come from that mismatch.

## Terra Cognita

The same design, storage code and stages apply, with these differences:

- Nothing is imported from a picture, so a card is called a **map**, not a world:
  "Your maps", "New map". The code is shared, so it says `world` throughout.
- New map offers: **start blank**, **use your own data** (CSV), **try an example**,
  or **open a map file**. There is no Borders tab, picture draft or picture
  replacement, so fault 4 and the drafts section do not apply.
- The Explore area is Terra Cognita's Earth. It keeps the name Explore.
- Maps made by an AI assistant through `/mcp` are fixed `#m=` links, and keep
  working exactly as now.
- Exported interactive maps stay locked viewers with no maps screen.

The apps share one Cloudflare account, so the "All accounts together" storage and
"All email" limits below are for both apps combined: each app gets half (4 GB and
45 emails a day).

## Faults this must fix

Reproduced on 2026-12-30, except where noted:

1. Importing a second map replaces the first world without warning, and the
   first world's timeline and styling attach to the second. Every world numbers
   its polities `polity_1`, `polity_2` and so on.
2. Importing a JSON project replaces the open one without asking.
3. Opening an editable link while on Earth replaces the Studio data without
   asking.
4. Leaving the polity editor drops an unfinished import. (Unapplied edits to an
   existing world go the same way; read from the code, not run.)
5. Two tabs on one project overwrite each other, and a project deleted in one
   tab returns when the other saves.
6. Clear followed by Undo brings the world back hidden.
7. Duplicating when storage is full reports failure but has already moved to an
   unsaved copy.
8. Reloading an accepted share link asks again and makes a second copy.
9. Deleting opens the oldest project. Switching projects changes light/dark mode.
10. Projects cannot be reached from the import screen, where the app opens.

## Goals

- One world, one map, one name, one card.
- Nothing replaces a world unless the person chose to replace it.
- The app is fully usable without an account.
- An account adds backup, other devices, and control over sharing.
- Only the owner, and people the owner chose, can open a world stored online.
- Expected running cost beyond the current Cloudflare plan at launch: $0, held
  there by limits in the code.

## Non-goals

- Several dated maps in one world. Duplicate a world to start the next date.
- Two people editing one world, comments, or merging versions.
- Public profiles or a gallery.
- Microsoft, Apple or password sign-in. Microsoft can be added later.
- One account across both apps. Each app has its own accounts and storage.
- Hiding stored worlds from the site's operator. The privacy page says so.

## What would make this a failure

- A sign-in wall, or repeated nagging to sign in.
- Anyone losing an existing project in the move.
- A share link that stays open after its owner turned it off.
- A bill nobody expected.

## Approaches

**Where worlds live**

1. **Chosen: the browser first, an optional account on top.** Starting needs no
   sign-up. Costs two ways of saving, so conflicts must be handled.
2. Account required. One way of saving, but every new visitor meets a sign-in.
3. Browser only. Simplest, but no other devices and no way to manage links.

**What a project holds**

1. **Chosen: one map.** Fixes every fault above.
2. Several dated maps with a timeline. Polities would have to be matched between
   maps; a much larger build.

**How people sign in**

1. **Chosen: Google, plus a six-digit code by email,** with the Better Auth
   library running in the existing Worker. No fee.
2. Cloudflare Access. Made for a team's own staff, not for public sign-up.
3. A hosted sign-in company. Less to run, but another supplier holding people's
   addresses, and a possible future bill.
4. Writing the sign-in code ourselves. Avoidable security risk.

## What people see

### Your worlds

`/app` opens here. **(call)** Each world has its own address, `/app#w=<id>`, so
reload and Back work.

```
Terra Altera                                   Earth   Sign in   ☀/☾
Your worlds                                          [+ New world]
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│  [preview]   │ │  [preview]   │ │  [preview]   │
│ Rice & Salt  │ │ High Castle  │ │ GDP map      │
│ 7 polities   │ │ Draft        │ │ Today's map  │
│ 2 hours ago ⋯│ │ Yesterday   ⋯│ │ 3 Dec       ⋯│
└──────────────┘ └──────────────┘ └──────────────┘
Recently deleted (1)
```

- Newest edit first. Search appears once there are more than 12. **(call)**
- ⋯ holds Rename, Duplicate, Download and Delete, plus Share when signed in.
- Delete acts at once with an Undo message. Deleted worlds stay in Recently
  deleted for 30 days, then go for good. **(call)** Deleting turns its links off,
  and restoring brings it back private.
- Signed in, each card says "On this device only" or shows that it is backed up,
  and worlds shared by others are listed under "Shared with you".
- Signed out, one quiet line: "Saved in this browser. Sign in to back up." It can
  be dismissed for good.
- With no worlds, the page is the New world choices.

### New world

Three starts: **upload a map picture** (with the built-in examples), **start from
today's borders**, or **open a project file**.

- Pictures, project files and editable links always make a new world, named from
  the map or file. This includes files dropped or pasted onto an open world.
- CSV files still add data to the open world. With none open, they start a world
  on today's borders. **(call)**
- JSON pasted into the Data panel that holds only region values still adds to the
  open world; a whole project opens as a new one. **(call)**

### Inside a world

```
‹ Worlds | Rice & Salt | Saved ✓     Borders  Data  Style  Export     ↩ ↪ View
```

- Click the name to rename. It is the only name: the card, heading, links and
  downloaded files all use it. An empty name keeps the old one.
- The save state reads Saving…, Saved, Saved on this device, or Not saved with a
  way to fix it. There is no Save button.
- **Borders** is the polity editor. For a world on today's borders it is not
  shown. **(call)**
- **Replace map picture** is in the Borders side panel. It names what will be
  removed (region values, timeline, styling) and offers "Import as a new world"
  first. Points placed by latitude and longitude stay.
- Undo restores everything a clear or replace removed, visibility included.

### Drafts

An import is saved as a draft from the moment the picture loads: the picture,
alignment, detected polities, edits and step reached. Leaving and returning
resumes there. Unapplied border edits to an existing world are kept as a draft
beside it, and reopening Borders offers Continue or Discard. Drafts and pictures
stay in the browser and are never sent to the server, as the site promises now.

### Earth

Present-day Earth is a separate area reached from the top bar. It keeps its last
view in this browser. **Save as a world** makes a card from what is on screen.

### Same world open twice

Every save carries the version it started from. If a newer one exists, nothing is
overwritten. The older tab or device says "This world changed somewhere else" and
offers **Load the newer version** or **Keep mine as a copy**. Editing a world that
was deleted elsewhere offers only the copy.

### Signing in

- A dialog with **Continue with Google** and an email field for a code.
- A code lasts 10 minutes and allows five attempts.
- The same verified email address by either route is one account.
- The first sign-in on a device lists the worlds in that browser and asks which to
  add. All are ticked. Nothing is added silently, because the computer may be
  shared.
- **Signing out removes the account's worlds from that browser.** Anything not yet
  backed up is listed first, with a choice to wait or download. Worlds that were
  never added to the account stay.
- The account page shows the email address, storage used, Sign out everywhere,
  Download all worlds, and Delete account.
- Deleting an account removes its worlds, links and sign-ins at once. Backups hold
  the database rows up to 30 days more; the privacy page says so.

### Sharing

| Setting | Who can open it |
|---|---|
| Private (default) | The owner |
| Anyone with the link | Whoever has the link, without signing in |
| Specific people | Invited addresses, once signed in |

- Everyone but the owner views only. The owner may allow viewers to **make a
  copy**, which becomes their own separate world. Off by default. **(call)**
- A link shows the latest saved version. **Freeze this version** makes it stay as
  it is now.
- Links can be turned off at any time, and stop working on the next open. A page
  already open keeps what it loaded. Turning sharing on again makes a new link.
- Invited people get an email and see the world under "Shared with you".
- The dialog says plainly that anyone who can view a map can save an image or its
  data. Not allowing copies hides the button; it is not protection.
- Signed-out people keep today's share link: a fixed copy that cannot be turned
  off. The dialog says so and offers sign-in for more control. **(call)**
- Existing `#m=` links work exactly as now.

## Moving existing projects

Runs once, on the first visit after release.

- A project with an imported world becomes one world. If the project is
  "Untitled project", it takes the world's name.
- A project with Studio data but no imported world becomes a world on today's
  borders.
- Anything saved on Earth inside a project becomes its own card, "<name> (Earth)".
  Values left from the removed History workspace become "<name> (History)".
- Empty projects are skipped.
- Light/dark mode comes from the project open last, then belongs to the app.
- Each world is read back and compared before it counts as moved. The old copies
  stay for 30 days after every project has moved. A project that cannot be read is
  left alone and listed with a download button.

## How it is built

### In the browser

- Worlds move from localStorage to IndexedDB: one store for the list (name, kind,
  polity count, dates, version, preview), one for documents, one for drafts. The
  list loads without opening any document.
- `src/projects.js` is replaced by a storage module with the same narrow job. The
  store in `src/store.js` stops reading storage while it loads; a world is opened
  first, then handed to it.
- The document format stays the one share links and JSON files use, so old files
  open. Everything read back still goes through `sanitizePayload`.
- Ask the browser for persistent storage once a first world exists. Browsers can
  otherwise clear a site's data; the signed-out line says "in this browser"
  for that reason.
- Tabs tell each other about saves with BroadcastChannel. The version check inside
  the save transaction is what protects the data.
- Previews are small images drawn from the 2D map after a save.
- The offline edition and exported HTML files have no accounts. The offline
  edition gets the worlds screen; exported files stay locked viewers.

### On the server

One Worker, as now, with new paths under `/api/auth/*`, `/api/worlds*` and
`/api/shared/*`, added to `run_worker_first`.

| Piece | Holds |
|---|---|
| D1 (new) | Accounts, sign-ins, world list, links, invitations |
| R2 (new, private) | World documents and previews |
| KV (existing) | Today's fixed share links, unchanged |
| Durable Object (existing) | Spending limits, extended |
| Email Sending (new) | Codes and invitations |

Tables beyond the library's own:

- `worlds`: id, owner, name, kind, polity count, revision, document key, bytes,
  created, updated, deleted.
- `shares`: id, world, mode (link or people), allow copy, frozen document key,
  created, turned off.
- `invites`: share, email, created.

**Saving.** Each save writes a new R2 object, then moves the row to it with one
update that requires the owner and the expected revision. If that update changes
nothing, the new object is deleted and the answer is 409. The replaced object is
deleted unless a frozen link uses it. A daily job removes stray objects and worlds
deleted over 30 days ago. Upload checks reuse the size and format checks in
`worker/maps.js`.

**Saving online** happens a few seconds after editing pauses and when the page is
left. The browser copy is always written first, so a lost connection costs nothing.

### Privacy and security rules

- Every world request takes the account from the session cookie, never from the
  request, and every query includes it. Someone else's world and a world that does
  not exist both answer 404.
- Shared requests check the link is on, and for invited people that the signed-in,
  verified address is on the list, every time. Responses are `no-store`.
- R2 has no public address. Everything passes through the Worker.
- The session cookie is `HttpOnly`, `Secure`, `SameSite=Lax` and limited to this
  host. Writes require this site's own origin.
- Google is used by redirect, asking only for name and email address, so the
  content security policy needs no outside scripts.
- Google and email join into one account only when Google reports the address as
  verified.
- Asking for a code gives the same answer whether or not an account exists.
- Codes are stored hashed. Secrets are Worker secrets, never in the repository.
- World and link ids are at least 100 random bits, like today's.

### Limits **(call)**

| Limit | Value |
|---|---|
| Worlds per account | 200 |
| One world | 8 MB compressed, as today |
| Storage per account | 200 MB, including deleted worlds and frozen links |
| All accounts together | 8 GB (4 GB per app), inside R2's included 10 GB |
| Codes per email address | 5 an hour |
| Codes per network address | 10 an hour |
| Invitations per account | 20 a day |
| All email | 90 a day (45 per app), inside the included 3,000 a month |

At a limit, saving falls back to the browser and says why. Email over the limit
suggests Google. New Cloudflare senders may start with a lower daily limit, which
gets the same message. The totals are one setting each, to raise as use grows.

### If something is switched off

Without its database, storage or secrets, the Worker reports accounts as
unavailable and the app hides sign-in. This covers previews, forks and local
development. A flag turns accounts off in an emergency without affecting worlds
saved in the browser.

## What the site's owner sets up

Needed before stage 2:

1. Turn on R2 in Cloudflare.
2. Approve the domain for Email Sending. It adds DNS records, including a DMARC
   record that rejects unauthenticated mail if none exists. Check first whether
   any other service sends mail from the domain.
3. Create a Google sign-in client and submit it for brand review.
4. Choose the contact address for account and privacy questions.
5. Read and approve the privacy and terms pages.

## Order of work

Each stage is released on its own and gets its own plan.

1. **Worlds.** Worlds screen, New world, one name, drafts, Earth apart, browser
   storage, the move, and every fault listed above. No server change.
2. **Accounts.** Sign-in, online saving, account page, privacy and terms pages.
3. **Sharing.** Links that can be turned off, frozen versions, invitations, copies.

The Support page and change log are updated in each stage.

## How we know it works

- An automated check for each fault above that fails on today's code.
- The move is tested with old projects of each kind, including one unreadable and
  one interrupted halfway.
- Two accounts and a signed-out visitor try every world and share request against
  each other's worlds. All are refused.
- A link that was turned off, a removed invitation, and a deleted world each stop
  opening.
- Two devices saving the same world never lose either version.
- Each limit is reached in a test and shows its message.
- The worlds screen, dialogs and rename work by keyboard and on a phone, in light
  and dark.

## Left to the builder

- Visual details, within the current look and `--cu-*` tokens.
- Exact wording, module boundaries and table columns.
- **First task of stage 2:** a small trial of Better Auth with D1 and email codes
  in this Worker, including its size and the 3-second CPU limit. Version
  1.7.32 ships D1 support and an email-code plugin; it was inspected, not run. If it does not fit, come back with an alternative.
