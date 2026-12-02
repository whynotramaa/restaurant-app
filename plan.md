# Restaurant platform plan

This file is the plan for the whole product. It covers the decisions, the people and what each of them can see and change, where data lives and how it moves, every flow, the code layout, what the apps share, the build order, and a to-do list for every phase.

`spec.md` is the original product spec. Where this file and `spec.md` disagree, this file wins. Section numbers such as (§8.3) point to `spec.md`. Lines marked **(our call)** are decisions made during planning that nobody asked for directly. Change any of them by editing this file.

## Decisions

| Area | Decision |
|---|---|
| Markets | Nepal and India |
| Currency | Set per outlet. Nepal shows `रू`, India shows `₹`. Amounts are integer paisa |
| Language | English only. The only non-Latin glyph is the Nepali rupee sign `रू`, from a system font fallback |
| Tax | Out of scope for now. No tax authority sync, no statutory bill format, no certification. The bill keeps a tax rate in config, set to 0 |
| Internet | Online only. No offline mode and no local hub. A 4G backup router at the counter is the advice for outages |
| Login | Email address and a one-time code, through Neon Managed Better Auth. No phone numbers and no PINs for now |
| Files | Menu photos, logos and supplier bill scans go to Neon Object Storage |
| Who joins | Invite only. The master admin invites every admin and staff member |
| Master admin | `rama.240000@gmail.com` is the master admin of the demo restaurant **Puzzles**. Each restaurant that buys the product gets its own master admin |
| Test accounts | Aliases of `hire.ramaa@gmail.com`, such as `hire.ramaa+admin@gmail.com`, `hire.ramaa+kitchen@gmail.com`, `hire.ramaa+waiter@gmail.com` and `hire.ramaa+guest@gmail.com` |
| Ordering | Guests order from their own phones by table QR and session code. No staff approval step. Admins can also enter orders at the counter |
| Waiters | Waiters do not take orders. They carry ready food to tables, tick it delivered and answer guest requests |
| Kitchen | A kitchen administrator runs the kitchen screen |
| Guests | Anyone who scans a table QR. Web only, no account and no onboarding |
| Users | Diners who sign in by email code, in the mobile app's user view or on guest web. One account for both. Loyalty, offers, bookings, pre-orders, order-ahead, bills and preferences need a user account |
| One restaurant | User accounts belong to Puzzles. There is no restaurant picker and no joining step. The schema stays multi-tenant so a second restaurant becomes a new tenant later |
| One sign-in | Staff and users sign in through the same email code screen. The API checks the email. An email with staff roles opens that person's staff view. Any other email opens the user view |
| Campaigns | The master admin and admins create and send them, to users who opted in only |
| Bookings | No deposit. Diners pay at the table, as they do today |
| Wallet | The user view shows a wallet button at the top right of the header, marked "coming soon". Nothing can be added and no balance exists |
| Payments | Cash, card and QR, recorded by an admin. The QR provider is PhonePe as named, left empty during testing |
| Messages | Email for codes, invites, reminders, summaries, guest notices and campaigns. Push for staff and users. No SMS |
| Attribution | Guest pages show "Powered by Octate Studio" |
| Plans and pricing | Placeholder tiers, listed under [Plans and pricing](#plans-and-pricing) |
| Design | The Mise design system artifact is the source for every screen |
| Admin parity | The web dashboard, the desktop app and the admin view of the mobile app have the same admin features. No surface gets a cut-down version |

## What changed from spec.md

- **Roles.** The spec's eight staff roles become four: master admin, admin, kitchen admin and waiter. Guests stay.
- **Waiters.** Waiters no longer take orders or approve QR orders. They run food and answer requests.
- **QR approval.** There's no first-order approval. The session code alone lets a phone order (§8.3 steps 6 to 9 are dropped).
- **Offline.** No offline operation and no local hub (§8.19, §9.10).
- **Tax.** No tax sync, statutory format or certification (§8.7 steps 8 and 9).
- **Identity.** Staff and guests sign in by email, not phone.
- **Languages.** English only, no local calendar.
- **Admin.** The desktop app and the web dashboard are full administration, not separate host, cashier and inventory modes. The spec's owner app becomes the admin view of the mobile app.
- **Accounts.** Payables, receivables, expenses and daily clearance are new. The spec does not have them.
- **Users.** The spec's single guest becomes two kinds of diner. Guests order at the table with no account. Users sign in and get loyalty, offers, bookings, order-ahead, stored bills and saved preferences. Users have a view in the mobile app, which the spec ruled out.
- **Wallet.** The spec rules out a stored-value wallet. The user view shows one as "coming soon". It goes live only after Phase 10 and a decision on holding customer money.

## Product shape

The product is three apps that share one database and one API.

1. **Administration** runs the restaurant. It is one set of features on three surfaces:
   - The web dashboard (Next.js) in any browser.
   - The desktop app (Tauri) on the counter PC, which adds thermal printing and the cash drawer.
   - The admin view of the mobile app (React Native) on the admin's phone.
2. **Staff** is the mobile app's kitchen view and waiter view. Each view shows only that job.
3. **Diners** use two surfaces:
   - Guest web (Next.js), from the table QR or the restaurant's link. Guests order here with no account. Users can sign in here too.
   - The user view of the mobile app, for signed-in users only.

A person with several roles sees a role switcher in the mobile app. A person who is both a kitchen admin and an admin switches between the kitchen view and the admin view. The web dashboard and the desktop app only open for people who hold the admin or master admin role.

## People and roles

### Roles

| Role | Who | Where they work |
|---|---|---|
| Master admin | The restaurant owner. One per restaurant | Web dashboard, desktop app, mobile admin view |
| Admin | Managers and counter staff | Web dashboard, desktop app, mobile admin view |
| Kitchen admin | Runs the kitchen | Mobile app kitchen view, on a phone or a kitchen tablet |
| Waiter | Runs food to tables | Mobile app waiter view |
| Guest | Diners at a table with no account | Guest web pages |
| User | Diners who signed in by email | Mobile app user view, guest web |
| Platform admin | The Octate Studio team | Platform console, in a late phase |

- One person can hold several roles. A waiter can also be a kitchen admin, and a kitchen admin can also be the master admin.
- The master admin alone assigns and removes roles.
- Roles belong to a person at an outlet. A person can be an admin at one outlet and a waiter at another.
- Users are a separate kind of account from staff. An email with staff roles opens only staff views. A staff member who wants to eat as a user signs in with a personal email that has no staff roles **(our call)**.

### Master admin

- **Sees** everything in their restaurant, across every outlet.
- **Does** everything an admin does.
- **Does alone** these things:
  - Invite admins, kitchen admins and waiters.
  - Change anyone's roles.
  - Revoke access, which signs the person out of every device at once.
  - Give loyalty bonus points.
  - Change outlet settings, branding, currency and service charge.
  - Set the limits for admins, such as the largest discount an admin can give without approval.
  - Approve requests that go over those limits.
  - Read the full audit log.
  - Export data.
  - Manage the subscription.
  - Hand the master admin role to another person.
- **Receives** approval requests, the end-of-day summary by email, alerts for voids, refunds, discounts over the limit, cash differences, low stock, overdue payables and low ratings.

### Admin

- **Sees** the live floor, orders, the kitchen state, bills, payments, cash, menu, stock, purchasing, accounts, guests, reports and their own activity in the audit log.
- **Does** these things:
  - Open and close tables.
  - Enter counter, takeaway and phone orders.
  - Bill and take payments.
  - Discount within their limit.
  - Void and refund with a reason.
  - Run the cash shift.
  - Edit the menu and availability.
  - Run stock and purchasing.
  - Record payables and receivables.
  - Do the daily clearance.
  - Manage tables and QR codes.
  - Answer guest requests.
- **Requests** discounts over the limit and voids after cooking starts. Both go to the master admin.
- **Never** invites people, changes roles, revokes access, gives loyalty bonuses or changes outlet settings.

### Kitchen admin

- **Sees** the tickets for their station, the all-day item counts, changes and cancellations, and scheduled pre-orders.
- **Does** these things:
  - Start and bump items and tickets.
  - Reorder tickets.
  - Fire held courses.
  - Mark items unavailable or available again.
  - Log waste.
- **Never** sees prices, bills, sales, guests, stock values or accounts.

### Waiter

- **Sees** the list of dishes ready to deliver with their table numbers, guest requests, and the tables in their outlet with their state.
- **Does** these things:
  - Tick a dish delivered.
  - Acknowledge and close a guest request.
  - Open a table and show its session code on screen **(our call)**.
- **Never** sees prices, bills, sales, guests, stock or accounts, and never takes orders.

### Guest

- **Sees** the menu, their table's items and status, their table's running bill, and the receipt page after paying.
- **Does** these things:
  - Join a table with the session code and order.
  - Send requests for a waiter, water or the bill.
  - Leave feedback.
  - Save the receipt as an image.
  - Sign in by email code from the receipt page to collect points for that bill, which makes them a user.
- **Never** goes through onboarding, earns or redeems points, books, pre-orders, gets campaigns, orders at a table without an open session, or sees another guest's data.

### User

- **Sees** the menu with their allergy warnings and diet filter, their loyalty card, tier, points history and rewards, their offers, every bill linked to them, their bookings, waitlist place, pre-orders and order-ahead orders, and their profile and preferences.
- **Does** these things:
  - Everything a guest does.
  - Onboard once in the app, as in [User onboarding](#user-onboarding).
  - Earn points on paid bills linked to them and redeem rewards, vouchers and campaign offers at billing.
  - Order ahead for pickup now or at a time slot, and pre-order for a booking.
  - Book a table and join the waitlist.
  - Save favourites, customisations and a usual order, and reorder from history.
  - Send gift vouchers and referrals by email.
  - Rate each order and each dish.
  - Turn email offers on or off, and set push notifications for orders, bookings and offers.
  - Export their data and delete their account.
- **Never** sees another diner's data, applies a reward to a bill that isn't theirs, or adds money to the wallet while it is "coming soon".

### Platform admin

- **Does** these things:
  - Create restaurants and outlets.
  - Set and replace a restaurant's master admin.
  - Manage subscriptions and feature flags.
  - Watch system health.
  - Send announcements.
- **Reads** a restaurant's data only during a support session that the platform logs and the master admin can see.

## Permission matrix

The master admin sets each "Limit" value in settings. A person with several roles gets the strongest permission among them. `packages/domain/src/permissions.ts` holds this table.

| Capability | Master admin | Admin | Kitchen admin | Waiter | Guest |
|---|---|---|---|---|---|
| Invite people, change roles, revoke access | Yes | No | No | No | No |
| Outlet settings, branding, currency, limits | Yes | No | No | No | No |
| Subscription and data export | Yes | No | No | No | No |
| Full audit log | Yes | Own actions | No | No | No |
| Give loyalty bonus points | Yes | No | No | No | No |
| View sales, reports and margins | Yes | Yes | No | No | No |
| Open and close tables | Yes | Yes | No | Yes | No |
| See the session code | Yes | Yes | No | Yes | Their table, after entering it |
| Place orders | Yes | Yes | No | No | With an open session |
| Discounts | Yes | Up to the limit, then request | No | No | Voucher codes only |
| Void before cooking starts | Yes | Yes, with a reason | No | No | No |
| Void after cooking starts | Yes | Request | No | No | No |
| Refund or correct a paid bill | Yes, by credit note | Request | No | No | No |
| Take payments | Yes | Yes | No | No | Pay by QR, once a provider exists |
| Open and close the cash shift | Yes | Yes, blind count | No | No | No |
| Edit menu and prices | Yes | Yes | No | No | No |
| Mark items unavailable | Yes | Yes | Yes | No | No |
| Start, bump and fire tickets | Yes | Yes | Yes | No | No |
| Tick dishes delivered | Yes | Yes | No | Yes | No |
| Answer guest requests | Yes | Yes | No | Yes | No |
| Stock, purchasing and suppliers | Yes | Yes | Waste log only | No | No |
| Payables, receivables, expenses, clearance | Yes | Yes | No | No | No |
| Guest profiles and contact details | Yes | Yes | No | No | Own only |
| Tables, floor plan and QR codes | Yes | Yes | No | No | No |
| Create and send campaigns | Yes | Yes | No | No | No |
| Rewards, tiers, challenges and earn rules | Yes | No | No | No | No |

A user has every guest permission plus the rows below. No staff role holds these, because they act on the diner's own account.

| Capability | User |
|---|---|
| Earn and redeem points, rewards and offers | Own bills only |
| Order ahead and pre-order | Yes, paid at the counter or the table |
| Book a table, join the waitlist | Yes, no deposit |
| See stored bills | Own bills only |
| Edit profile, preferences, consent and notifications | Own only |
| Export and delete their account | Own only |

## Boundaries

### Restaurant and outlet

- A restaurant is a tenant. An outlet is one location of that restaurant. Puzzles starts with one outlet.
- Every row in the database carries `tenant_id`. The API scopes every query and every sealed live query to the signed-in person's restaurant and outlet. Postgres row-level security stays off, because Neon Realtime rejects live queries on tables that use it. Turn it on for tables no live query reads, or everywhere once Realtime supports it.
- The API takes the restaurant from the signed-in person's session, the table QR token or the restaurant's web address. It never trusts a restaurant id that an app sends **(our call)**.
- Guest accounts belong to one restaurant. The same email at two restaurants is two unrelated guests. No guest data crosses restaurants.
- Staff screens show one outlet at a time. Admin surfaces have an outlet switcher when the restaurant has more than one.

### Money

- Every amount is an integer number of paisa, in the outlet's currency.
- Bill totals come from one function, `computeBill` in `packages/domain`. The API calculates every stored total. Apps use the same function only to preview.
- A paid bill never changes. A correction is a credit note that points at the original, plus a new bill when needed.
- Bill numbers run in sequence per outlet with no gaps and no reuse.
- The platform never holds a diner's money. The wallet in the user view is a "coming soon" sheet with no balance behind it.
- Bookings take no deposit. Order-ahead and pre-orders are paid at the counter or the table until Phase 10.
- Points post when a bill linked to a user is paid. A credit note against that bill reverses its points.

### Records that never change

`events`, `bill_lines`, paid bills and payments accept inserts only. Database triggers block updates and deletes on them. Every sensitive action writes an event with the person, their role, the device, the time and the reason.

Sensitive actions are these:

- Voids, discounts, refunds, credit notes and reprints.
- Cash shift close and clearance.
- Role changes, invites and revocations.
- Loyalty bonuses.
- Menu price changes.
- Stock adjustments.

## Where data lives

| Place | What it holds |
|---|---|
| Neon Postgres | Every record for every restaurant. The only source of truth |
| API functions | Nothing. Each request runs on Vercel and keeps no state between requests |
| Neon Realtime | Open live query subscriptions only. No state that matters |
| Staff and admin devices | The sign-in session, a cached copy of the menu and settings, and unsent order drafts |
| Desktop app | Printer and cash drawer settings for that PC, kept locally |
| Guest browser | A random browser key that ties the phone to its table session, the cart, and a user session after email sign-in |
| Mobile user view | The user's sign-in session, a cached menu, and a cached copy of their bills. The API holds every bill, so a new phone shows the full history |
| Neon Auth | Sign-in identities, email codes and sign-in sessions |
| Neon Object Storage | Menu photos, logos and supplier bill scans, in the `uploads` bucket. Postgres stores only each file's key |
| Email provider | Outgoing mail only |
| Payment provider | Card and QR payment data. The platform stores only the reference and the amount |

### Data owners

| Data | Written by | Read by |
|---|---|---|
| Restaurant, outlets, settings, branding | Master admin, platform admin | Every app of that restaurant |
| People, roles, invites, sessions | Master admin, the API at sign-in | The API on every request |
| Floor plan, tables, QR codes | Admins | Admin surfaces, waiter view, guest web |
| Table sessions and guest browser links | Admins, waiters, the API at code entry | Admin surfaces, waiter view, guest web |
| Menu, modifiers, stations, availability | Admins, kitchen admin for availability | Every app |
| Orders and order items | Guests, admins | Kitchen view, waiter view, admin surfaces, guests for their own table |
| Bills, bill lines, payments | Admins, the API | Admin surfaces, guests for their own table |
| Cash shifts and clearance | Admins | Admins, master admin |
| Approval requests | Admins | Master admin, the requester |
| Events | The API on every command | Master admin in the audit log, reports |
| Guests, loyalty, vouchers, feedback | Guests, users, admins, master admin for bonuses | Admin surfaces, the user themself |
| User profile, preferences, allergies, consent | The user | The user, admin surfaces. Allergies alone reach kitchen tickets and the waiter view, with no name |
| Campaigns and offers | Master admin, admins | Admin surfaces, the users they target |
| Stock, purchases, suppliers | Admins, kitchen admin for waste, the API on each sale | Admin surfaces |
| Payables, receivables, expenses | Admins | Admin surfaces |

## How data moves

### Commands, events and live updates

Every app reads and writes through the API. No app connects to the database.

1. The app sends a command such as `order.place`, with an id the app generates. Sending the same id twice has no extra effect.
2. The API checks the session, the person's role at the outlet and the permission.
3. The API checks the state change against the shared state machine.
4. In one transaction the API updates the rows and appends one or more events.
5. The write returns its transaction id (`pg_current_xact_id()`), and the API sends it back with the result.
6. Each app subscribes to sealed live queries through Neon Realtime. Postgres pushes each committed change to every subscribed app, so screens update without polling. The app that sent the command waits for its transaction id with `awaitTxId()` before it drops its optimistic state.

A live query is a read-only `SELECT` that the API writes and seals with `NEON_REALTIME_SECRET` after it checks the session. Apps receive the sealed query and cannot read or change its SQL or parameters. Each live query filters by `tenant_id` and outlet and joins through the person's roles, so revoked access drops out of the results. Sealed queries are short-lived, and apps renew them from the API before they expire.

### What each surface listens to

| Surface | Live updates |
|---|---|
| Admin surfaces | Tables, orders, kitchen progress, bills, payments, guest requests, approvals, stock alerts |
| Kitchen view | Tickets for the chosen station, changes and cancels, fired courses, availability |
| Waiter view | Dishes ready to deliver, guest requests, table states |
| Guest table web | Their table's items, their bill, availability, request acknowledgements |
| Guest web | Their booking, waitlist position and pre-order status |
| Mobile user view | Their points, order-ahead and pre-order status, bookings, waitlist position, new bills and new offers |

### Printing

- The desktop app prints to thermal printers over the network and USB with ESC/POS. It prints kitchen tickets for outlets that want paper in the kitchen, bills, receipts, session code slips and table QR sheets.
- The web dashboard and the mobile admin view print bills and receipts through the system print dialog. They do not drive thermal printers.
- The desktop app opens the cash drawer through the receipt printer's drawer port.

### Payments

1. An admin picks the method on the bill: cash, card, QR or a credit account.
2. Cash and card are recorded by the admin on the spot.
3. QR is recorded by the admin after the guest shows the paid screen, until a payment provider is connected.
4. Once a provider is connected, the API creates the QR, the provider confirms through a webhook, and nobody sees "Paid" before that.
5. When payments cover the bill, the bill moves to paid and the table moves to cleaning.

### Email

The API sends every email through one provider. The emails are:

- Sign-in codes.
- Invites.
- Role changes and revocations.
- Approval requests to the master admin.
- The daily end-of-day summary.
- Payable due reminders to admins.
- Receivable reminders and statements to credit customers.
- Purchase orders to suppliers.
- Guest booking, waitlist, pre-order and reward notices.
- Campaigns, sent only to users who turned on email offers. Every campaign email has an unsubscribe link. Codes, reminders and receipts are transactional and send without that opt-in.

### Push notifications

The mobile app gets push notifications through Expo when it is closed:

- Kitchen view: new tickets and cancellations.
- Waiter view: dishes ready and guest requests.
- Admin view: approvals, cash differences and stock alerts.
- User view: order ready for pickup, table ready from the waitlist, booking reminders, points earned and offers. The user view asks for push permission at first launch.

## State machines and who moves them

The machines live in `packages/domain/src/machines.ts`.

### Table

| From | To | Caused by |
|---|---|---|
| free | seated | An admin or waiter opens the table. The API creates the session and its code |
| free | reserved | The system holds the table for a booking, or an admin holds it by hand |
| reserved | seated | An admin seats the booking |
| reserved | free | The booking is cancelled or marked no-show |
| seated | ordered | The system, on the first item sent |
| seated | free | An admin or waiter closes a table that never ordered |
| ordered | served | The system, when every live item is delivered |
| served | ordered | The system, when a new item is sent |
| seated, ordered or served | bill_requested | A guest or an admin asks for the bill |
| bill_requested | ordered or served | The system, when someone orders more |
| bill_requested | paid | The system, when payments cover the bill. The session closes and its code stops working |
| paid | cleaning | The system, right after payment |
| cleaning | free | An admin or waiter marks the table reset |

Merging tables, splitting a table, moving a party and moving a bill are admin actions on the session.

### Order item

`pending_approval` and `rejected` leave the machine, because nothing needs approval.

| From | To | Caused by |
|---|---|---|
| draft | sent | A guest or an admin places the order. Drafts live in the cart and never reach the server |
| draft | held | An admin places a later course |
| held | sent | The kitchen admin or an admin fires the course |
| sent | preparing | The kitchen admin starts the ticket |
| preparing | ready | The kitchen admin bumps the item or the ticket. Waiters see it in their delivery list |
| ready | served | A waiter or an admin ticks it delivered |
| held or sent | voided | An admin voids it with a reason |
| preparing, ready or served | voided | The master admin voids it, or approves an admin's request |

### Bill

| From | To | Caused by |
|---|---|---|
| none | open | The system, when the bill is requested or a counter order starts |
| open | requested | A guest or an admin asks for the bill |
| requested | open | Someone orders more |
| open or requested | partially_paid | A payment covers part of the total |
| open, requested or partially_paid | paid | Payments cover the total |

`synced` leaves the machine with tax. A credit note is a separate bill with `kind = credit_note`.

### Booking, waitlist and pre-order

These keep the spec's machines (§7.4 to §7.6), with no deposit states. Users create them on guest web or in the user view. Admins confirm, seat, cancel and mark no-shows. The kitchen admin bumps pre-orders and order-ahead orders to ready.

### Invite and access

| From | To | Caused by |
|---|---|---|
| none | invited | The master admin invites an email with roles |
| invited | active | The person signs in with the emailed code |
| invited | expired | Seven days pass without sign-in **(our call)** |
| active | revoked | The master admin revokes access. Every session ends at once |
| revoked | active | The master admin restores access |

### Purchase order

| From | To | Caused by |
|---|---|---|
| draft | sent | An admin sends it to the supplier by email |
| sent | partly_received | An admin receives part of the stock |
| sent or partly_received | received | An admin receives the rest |
| draft or sent | cancelled | An admin cancels it |

### Payable and receivable

| From | To | Caused by |
|---|---|---|
| open | partly_paid | A payment covers part of it |
| open or partly_paid | paid | Payments cover all of it |
| open or partly_paid | overdue | The due date passes. The system moves it |
| overdue | partly_paid or paid | A payment arrives |

## Flows

### Set up the demo restaurant

1. A seed script creates the restaurant **Puzzles**, its first outlet, currency and settings.
2. The script makes `rama.240000@gmail.com` the master admin.
3. The master admin signs in on the web dashboard with an emailed code.
4. The master admin draws the floor plan, adds tables and prints the table QR codes.
5. The master admin builds the menu with categories, items, modifiers and kitchen stations.
6. The master admin invites the test accounts with their roles.

### Invite, sign in and revoke

1. The master admin enters an email and picks roles and outlets.
2. The API stores the invite and emails a link.
3. The person opens any app, enters their email and gets a six-digit code.
4. Neon Auth signs them in. The API grants access only if the email has an active invite or roles, so a signed-in email with neither sees nothing.
5. The app shows the views their roles allow.
6. When the master admin revokes access, the API removes the person's roles and ends their Neon Auth sessions. The API rejects every request from a person with no active role, so their apps lose access on the next request or live query renewal.

### Open a table

1. An admin taps a free table on the floor, or a waiter taps it in the waiter view.
2. The API opens a session, moves the table to seated and creates a session code.
3. The screen shows the code. The desktop app can print it on a slip.
4. Staff give the code to the guests.

### Guest orders by QR

1. The guest scans the table QR. Guest table web loads the restaurant's branded menu.
2. If the table has no open session, the menu is view-only and tells the guest to ask staff.
3. If the browser is already linked to the session, the guest orders.
4. Otherwise the page asks for the session code.
5. After too many wrong codes, the API blocks that browser for the session and alerts admins and waiters.
6. With the right code, the API links the browser to the session.
7. The guest fills the cart and places the order. Items go to sent.
8. Every item stores the browser it came from.
9. When the session closes, the code and every link stop working.

### Counter, takeaway and phone orders

1. An admin starts an order on any admin surface and picks dine-in, counter, takeaway or phone.
2. The admin adds items, modifiers, notes and courses.
3. Items go to sent, or held for later courses.

### Kitchen

1. Tickets appear on the kitchen view for their station.
2. Ticket heads change colour as they pass the time limits set for the station.
3. The kitchen admin starts a ticket, then bumps items or the whole ticket.
4. Bumped items appear in the waiters' delivery list.
5. Changes and cancellations appear as alerts on the ticket until acknowledged.
6. Marking an item unavailable removes it from the guest menu and every staff screen at once.
7. The kitchen admin fires held courses.

### Deliver food

1. A ready dish appears in every waiter's delivery list with its table, oldest first.
2. A waiter takes it to the table and ticks it delivered.
3. The dish leaves every waiter's list. The guest's status shows it served.

### Guest requests

1. The guest taps a request for a waiter, water or the bill.
2. Waiters and admins see it.
3. A waiter acknowledges it, and closes it when done.
4. A bill request also moves the table to bill_requested and opens the bill.

### Bill and payment

1. An admin opens the table's bill. Each line shows whether a guest phone or an admin added it.
2. The admin applies discounts within their limit, vouchers or loyalty rewards.
3. `computeBill` adds the service charge and rounding.
4. The admin splits the bill by item, by seat, equally or by amount, or merges bills.
5. The admin records cash, card, QR, a credit account or a mix.
6. The bill moves to paid. The desktop app prints it on the receipt printer. Other surfaces use the print dialog.
7. The table moves to cleaning. The guest page asks for feedback.

### Dispute, void and refund

1. A guest disputes an item. The admin sees which phone or person added it and when.
2. Before cooking starts, the admin voids it with a reason.
3. After cooking starts, the admin sends a void request to the master admin.
4. After payment, a refund is a credit note. Admins request it and the master admin approves.
5. Each action writes an event and alerts the master admin.

### Approval

1. An admin tries an action above their limit.
2. The API creates an approval request with the details and the reason.
3. The master admin gets a push notification and an email.
4. The master admin approves or rejects it from any admin surface.
5. The admin sees the result. The API writes the outcome as an event.

### Cash shift

1. An admin opens a shift and enters the opening cash.
2. At close, the admin counts cash without seeing the expected amount.
3. The API compares counted and expected amounts per payment method.
4. The API records the difference and alerts the master admin.

### Daily clearance

1. At day end, an admin opens the clearance screen.
2. The screen lists each payment method with its recorded total.
3. The admin enters what actually arrived: the cash counted, the card settlement and the QR settlement.
4. The admin marks each method cleared, or flags the difference with a note.
5. The admin records bank deposits of cash.
6. Closing the day locks that day's bills against new payments **(our call)**.
7. The master admin gets the end-of-day summary by email.

### Stock

1. Admins define stock items with units and conversions, such as a 5 kg bag counted in grams.
2. Recipes link menu items to stock quantities.
3. Each sale deducts recipe quantities.
4. Stock below its minimum level appears in the "running low" list.
5. Admins count stock on the desktop, the web or the phone. The count replaces the expected quantity and records the difference.
6. The kitchen admin and admins log waste with a reason.
7. The variance report compares actual use with recipe use.

### Purchasing

1. The "to buy" list suggests quantities for every item below its minimum.
2. An admin turns the list into purchase orders per supplier and emails them.
3. When stock arrives, an admin records what came in against the order. Stock goes up and the item cost updates.
4. The supplier's bill becomes a payable with a due date.

### Payables

1. Each supplier bill, rent, utility and other expense is a payable with a due date.
2. The "to pay" list shows what is due and what is overdue.
3. An admin records payments by cash, bank or QR, in full or in part.
4. Admins get an email before a payable falls due. The master admin gets an alert when one goes overdue.

### Receivables

1. A bill settled on a credit account becomes a receivable for that customer.
2. The "to collect" list shows what each customer owes and for how long.
3. An admin emails a statement or a reminder to the customer.
4. An admin records collections in full or in part.

### Sign in

1. Anyone opens the mobile app and enters their email, then the emailed code.
2. If the email holds staff roles, the app opens that person's staff view: kitchen, waiter or admin, with the role switcher when they hold several.
3. If the email holds no staff roles, the app opens the user view. A first sign-in starts user onboarding.
4. Guest web offers the same sign-in. It never opens staff screens.

### User onboarding

Guests never see onboarding. Every step after step 3 has a skip, and every answer can change later in settings.

1. On first launch the app shows one welcome screen and asks for push permission.
2. The user enters their email and the emailed code.
3. The user enters their name and a username. Birthday is optional and unlocks the birthday reward.
4. The user picks how they eat: veg, non-veg, eggetarian, vegan, Jain, halal, or no onion and garlic.
5. The user picks allergies: peanuts, tree nuts, dairy, gluten, egg, soy, sesame, shellfish, fish, plus free text. The screen says that warnings depend on the menu data the restaurant enters.
6. The user picks what they like: dish categories from the live menu, a spice level and favourite drinks.
7. The user picks ingredients they avoid, beyond allergies.
8. The user sets how they dine: usual party size, seating preference and occasions such as an anniversary.
9. The user turns email offers on or off. The toggle starts off.
10. The app adds the welcome points and opens the loyalty card.

### Preferences at work

1. The menu warns on every dish that contains one of the user's allergens. Adding that dish to the cart needs a second tap.
2. The menu applies the user's diet filter by default and puts liked categories first.
3. Each item a user orders carries an allergy line on the kitchen ticket, such as "Allergy: peanuts", with no name.
4. The waiter view and the admin floor show an allergy tag on that table.
5. Bookings bring the seating preference and occasion into the booking calendar.

### Loyalty

1. A bill links to a user in one of three ways: they ordered at the table while signed in, staff scanned the member QR in their app, or staff looked them up by email.
2. A guest can also sign in from the receipt page on guest web, which links that bill to their account.
3. Paid bills linked to a user earn points at their tier's rate. Double-points days and challenges add more.
4. The user sees their tier, progress to the next reward and a points history with a reason on every line.
5. The master admin sets rewards, tiers, challenges and earn rules, and can give bonus points with a reason.
6. An admin redeems rewards, vouchers and campaign offers at billing, within the discount limits.
7. A referral gives points to both users after the new user's first paid bill.
8. Ratings below the threshold alert the master admin.

### Bills for diners

1. Every paid bill linked to a user appears in the user view, newest first, with lines, modifiers, service charge, tax, payment method, bill number and any credit note against it.
2. The user can share a bill or save it to their photos as an image.
3. After paying, a guest on guest web sees a receipt page in the Daylight theme with a **Save image** button. The page stays at an unguessable link for 30 days **(our call)**.
4. Diners never print. Printing stays on admin surfaces.

### Campaigns

1. The master admin or an admin picks an audience, such as visited in the last 30 days, lapsed for 60 days, birthday this month, a tier, a diet or liked categories.
2. They attach an offer, which is a voucher with an expiry.
3. The API sends it to opted-in users in that audience, by email and to the offers inbox, with push for users who allowed offers.
4. Nobody gets more than one campaign a week **(our call)**.
5. Redemption runs through billing like any voucher.

### Bookings, waitlist, pre-orders and order-ahead

These follow the spec flows (§8.11 to §8.13), with email and push in place of SMS, admins in place of hosts, and no deposits. Order-ahead is a takeaway order with a pickup time, paid at the counter. An admin can set a cap on unpaid order-ahead value per user **(our call)**.

### End of day

1. The API builds a summary of sales, covers, average bill, payment mix, discounts, voids, cash difference, low stock and payables due.
2. The API emails the summary to the master admin.

## Architecture

### Stack

| Part | Tech | Hosting |
|---|---|---|
| Language | TypeScript everywhere, plus Rust for the desktop app's native printing | |
| Monorepo | pnpm workspaces | |
| API | Hono on Vercel functions, with the Neon serverless driver. No long-running server | Vercel |
| Database | Neon Postgres with Drizzle | Neon, a branch per environment |
| Auth | Neon Managed Better Auth with email codes. The API keeps roles, invites and permissions in its own tables | Neon |
| Files | Neon Object Storage, uploaded from apps through presigned URLs the API issues | Neon |
| Realtime | Neon Realtime (beta). The API seals live queries and Postgres pushes committed changes to subscribed apps. Needs Postgres 18 and a supported region such as `aws-ap-southeast-1` | Neon |
| Scheduled jobs | Vercel Cron calls API routes for the end-of-day summary, due reminders and overdue status changes | Vercel |
| Email | Resend **(our call)** | Resend |
| Admin web | Next.js, client-rendered, built as a static export | Vercel |
| Desktop | Tauri, loading the same static admin build | Installers from GitHub releases, with the Tauri updater |
| Guest web | Next.js with server rendering for fast menus | Vercel |
| Mobile | React Native with Expo | Expo builds, internal test tracks first |
| Data fetching | TanStack Query in every app | |
| Validation | Zod schemas in `packages/domain` | |
| Errors | Sentry in every app and the API **(our call)** | Sentry |

### Repository layout

```
apps/
  api/        Hono on Vercel functions: commands, queries, live query sealing, email, cron jobs
  admin/      Next.js admin dashboard, static export, used by web and desktop
  desktop/    Tauri shell around apps/admin, plus Rust for printers and the drawer
  guest/      Next.js guest pages: table ordering, receipt page, restaurant page, user sign-in, loyalty, bookings
  mobile/     Expo app with admin, kitchen, waiter and user views
  platform/   Next.js platform console (late phase)
packages/
  domain/     State machines, money, bill totals, permissions, Zod schemas, ids
  db/         Drizzle schema and migrations, used only by apps/api and scripts
  client/     Typed API client from Hono RPC, plus the Neon Realtime client
  queries/    TanStack Query hooks per resource, shared by admin web, desktop and mobile
  tokens/     Mise tokens as CSS variables for the web and a TypeScript object for React Native
  ui-web/     Mise components for React DOM
  ui-native/  Mise components for React Native
```

### What is shared and what is not

| Code | Shared by | Not shared |
|---|---|---|
| `domain` | Every app and the API | |
| `db` | API and scripts | Apps never import it |
| `client` and `queries` | Admin web, desktop, mobile, guest web | |
| Admin screens | Web dashboard and desktop, as one codebase | The mobile admin view has its own React Native screens on the same `queries` hooks |
| `tokens` | Every app | |
| `ui-web` | Admin web, desktop, guest web | |
| `ui-native` | Mobile | |
| Thermal printing and the cash drawer | Desktop only | Web and mobile use the system print dialog |
| Push notifications | Mobile only | |
| Guest pages | Guest web only | |

The desktop app is not a second admin codebase. It runs the same admin build as the web dashboard, so every admin feature lands on both at once. The mobile admin view is the one surface that costs extra. It shares the data, rules and hooks, and rebuilds the screens in React Native.

### Rules for the code

- Business rules live only in `packages/domain`. An app that needs a rule imports it.
- Only the API writes to the database.
- Each admin feature is done when it works on the web dashboard, the desktop app and the mobile admin view. A phase cannot close with an admin feature missing from mobile.
- Every write is a command with a client-generated id and an event in the same transaction.
- Every amount is integer paisa. Every time is stored in UTC and shown in the outlet's time zone.

## Design

- The Mise design system artifact is the source for every screen: https://claude.ai/artifact/Vida17N5Sjb8Bn7dMwmd9W
- Its tokens, voices, components, motion rules and copy rules apply as written. Where its docs and its code disagree, its code wins, except for the kitchen text style, where `tokens.json` wins (26/32, weight 500).
- Money shows `रू` for Nepal and `₹` for India, in place of Mise's `Rs`.
- The amount of decoration depends on the surface:

| Surface | Mise expression |
|---|---|
| Guest web | Full: stickers, drawings, sentence filters, fly-to-cart, patterns |
| Loyalty and rewards on guest web | Full, Daylight theme |
| Mobile user view | Full. Daylight theme for loyalty, rewards, bills and the receipt page |
| Admin dashboards and the end-of-day summary | High: count-ups, sparklines, alert tags |
| Admin work screens such as orders, billing, stock and accounts | Medium: state colours only, no tilt, no decorative motion |
| Waiter view | Low: large targets, status colours, no stickers |
| Kitchen view | Minimal: high-contrast text and age colours only |

- Mise has no designs yet for billing, cash, stock, purchasing, accounts, reports, data tables, the audit log, settings, people management or the waiter delivery list. Each gets designed from Mise tokens and components before it is built.

## Plans and pricing

These tiers are placeholders until pricing is decided. Prices are per outlet per month.

| Tier | Nepal | India | Includes |
|---|---|---|---|
| Starter | रू 2,999 | ₹1,999 | Admin on all surfaces, QR ordering, kitchen and waiter views, billing, cash |
| Growth | रू 5,999 | ₹3,999 | Starter plus stock, purchasing, payables, receivables and clearance |
| Pro | रू 9,999 | ₹6,999 | Growth plus loyalty, bookings, waitlist, pre-orders and multi-outlet reports |

## Build order

The web dashboard comes first, then guest ordering and the staff views to complete the loop, then the desktop app, then the mobile admin view.

- **The web dashboard comes first** because every other surface needs the menu, tables and people it creates.
- **Guest web and the staff views come second** so Puzzles can run a real order from QR to delivery to bill as early as possible.
- **The desktop app is fast to build** because it wraps the admin build. It mostly adds printing and the cash drawer.
- **The mobile admin view comes after the loop works**, then keeps pace with every later admin module.

| Phase | Delivers |
|---|---|
| 0 | Foundations: repo, schema changes, API, auth, tokens, components |
| 1 | Web dashboard core: people, menu, floor, tables, orders, billing, cash, approvals, audit |
| 2 | Guest table ordering on the web |
| 3 | Mobile app with the kitchen view and the waiter view. The loop works end to end |
| 4 | Desktop app with printing and the cash drawer |
| 5 | Mobile admin view with every phase 1 feature |
| 6 | Stock and purchasing on all three admin surfaces |
| 7 | Accounts: payables, receivables, expenses, clearance on all three admin surfaces |
| 8 | Reports and the end-of-day summary on all three admin surfaces |
| 9 | Users: the mobile user view, onboarding, preferences, loyalty, stored bills, offers, campaigns, bookings, waitlist, pre-orders, order-ahead |
| 10 | Payment provider integration |
| 11 | Platform console, subscriptions and onboarding new restaurants |

## To-do

### Done

- [x] Product spec draft in `spec.md`
- [x] Mise design system v1 with tokens, 25 component cards, `bundle.css` and `bundle.js`
- [x] Stack chosen
- [x] pnpm workspace, shared `tsconfig.base.json`, `.gitignore`, `.env.example`, dependencies locked
- [x] `packages/domain` with state machines, transition checks, pre-order fire time, money in paisa, even split, `computeBill`, permission matrix and UUIDv7 ids
- [x] `packages/db` Drizzle schema for the core loop, with one open session per table, unique open session codes and unique bill numbers

### Phase 0: foundations

Repository and services

- [ ] Create a git repository
- [x] Create the Neon project and put its connection, storage and auth settings in `.env`
- [ ] Add `preview` and `prod` branches to the Neon project
- [ ] Turn on Neon Auth with email codes and fill `NEON_AUTH_BASE_URL`
- [ ] Generate storage keys and fill the storage values in `.env`
- [ ] Create the Resend account and verify a sending domain
- [ ] Create the Sentry projects
- [ ] Add `apps/api`, `apps/admin`, `apps/guest`, `apps/mobile` and the shared packages from the layout above

Domain changes

- [ ] Replace the roles with `master_admin`, `admin`, `kitchen_admin` and `waiter`
- [ ] Rewrite the permission matrix to match this plan
- [ ] Remove `pending_approval` and `rejected` from the order item machine
- [ ] Remove `synced` from the bill machine
- [ ] Add the invite, purchase order, payable and receivable machines
- [ ] Make `formatMoney` take the currency and print `रू` or `₹`
- [ ] Add Zod schemas for every command

Schema changes

- [ ] Replace phone and PIN on users with email
- [ ] Add `master_admin_user_id` to tenants
- [ ] Add invites with status, roles, outlets and expiry
- [ ] Replace staff sessions and devices with a link from each user to their Neon Auth identity
- [ ] Reduce guest browser link status to linked and blocked
- [ ] Remove the tax sync assumptions from bills
- [ ] Add guest requests
- [ ] Add a counter per outlet for bill numbers
- [ ] Generate and run the first migration on the `dev` branch
- [ ] Add triggers that block updates and deletes on `events`, `bill_lines`, paid bills and payments
- [ ] Enable Neon Realtime on the project, on Postgres 18 in a supported region
- [ ] Give every live-read table a primary key, and keep row-level security off on those tables
- [ ] Seed script for Puzzles, its master admin and the test accounts

API

- [ ] Hono on Vercel functions with command and query routes
- [ ] Command runner that checks permission, checks the state change, writes rows and an event in one transaction, then publishes
- [ ] Seal live queries per outlet and resource, scoped by tenant, outlet and role, with a renew route
- [ ] Return each command's transaction id so apps can call `awaitTxId()`
- [ ] Vercel Cron routes for the end-of-day summary, reminders and overdue status
- [ ] Verify Neon Auth sessions on every request and load the person's roles
- [ ] Grant access only to invited emails
- [ ] Revoke a person in one call: remove roles and end their Neon Auth sessions
- [ ] Presigned upload and download URLs for Neon Object Storage
- [ ] Email sending through Resend with templates for codes and invites
- [ ] Hono RPC types exported for `packages/client`

Design in code

- [ ] Fix the Mise mismatches in the artifact so its docs match its code
- [ ] `packages/tokens` generated from Mise `tokens.json`, for the web and React Native
- [ ] `packages/ui-web` with Mise buttons, fields, chips, sheets, toasts, states, table tiles and data tables
- [ ] `packages/ui-native` with the same set for React Native
- [ ] Load Haffer XH and Season Mix from Mise's font files, and Stack Sans Notch and Caveat Brush from Google Fonts

### Phase 1: web dashboard core

Access

- [ ] Sign in by email code
- [ ] Outlet switcher
- [ ] People screen for the master admin: invite, assign roles per outlet, revoke and restore, resend invites
- [ ] Transfer the master admin role
- [ ] Settings: outlet name, currency, time zone, service charge, rounding, branding, session code rules, attempt limit, admin limits

Menu

- [ ] Categories with order
- [ ] Items with description, price, diet mark, spice level, prep time, station and photo or drawing, with photos uploaded to Neon Object Storage
- [ ] Modifier groups with minimum and maximum choices, and price changes
- [ ] Availability toggle and time windows
- [ ] Kitchen stations

Floor and tables

- [ ] Floor plan editor with areas, table shapes, seats and positions
- [ ] Live floor with table states, timers and actions
- [ ] Open, close, merge, split and move tables
- [ ] Session code display
- [ ] Table QR code generation and a printable QR sheet

Orders

- [ ] Live order board across every table and channel
- [ ] Counter, takeaway and phone order entry with modifiers, notes, seats and courses
- [ ] Fire held courses
- [ ] Kitchen progress per order
- [ ] Guest requests list with acknowledge and close

Billing and cash

- [ ] Bill screen with line origins
- [ ] Discounts within the limit, with a request above it
- [ ] Split by item, seat, equal share or amount, and merge bills
- [ ] Record cash, card, QR, credit account and mixed payments
- [ ] Print bills and receipts through the print dialog
- [ ] Void before cooking with a reason, and request a void after
- [ ] Credit note requests for refunds
- [ ] Credit accounts for named customers
- [ ] Open shift and blind close

Control

- [ ] Approval inbox for the master admin
- [ ] Audit log with filters by person, action and date
- [ ] Notification centre
- [ ] Dashboard with today's sales, covers, average bill, open tables and payment mix
- [ ] Empty, loading and error states on every screen

### Phase 2: guest table ordering

- [ ] Table QR opens the restaurant's branded menu
- [ ] View-only menu when the table has no open session
- [ ] Session code entry with an attempt limit and a block that alerts staff
- [ ] Browser link to the session, so later orders skip the code
- [ ] Menu with categories, sentence filter, item detail, modifiers, diet marks and spice level
- [ ] Cart and order placement
- [ ] Live item status
- [ ] Requests for a waiter, water and the bill
- [ ] Running bill with line origins
- [ ] Feedback after payment
- [ ] Receipt page in the Daylight theme with **Save image**, at an unguessable link for 30 days
- [ ] "Powered by Octate Studio" footer
- [ ] Fast first load on low-end Android phones

### Phase 3: mobile app, kitchen and waiter

- [x] Expo app with email code sign-in
- [x] Role switcher for people with several roles
- [x] Push notification setup

Kitchen view

- [x] Station picker
- [x] Ticket grid with age colours from station time limits
- [x] Start, bump item and bump ticket
- [x] Reorder tickets by hand
- [x] Fire held courses
- [x] All-day item counts
- [ ] Change and cancel alerts that stay until acknowledged
- [x] Mark items unavailable and available
- [x] Waste log entry
- [x] Tablet and large screen layouts

Waiter view

- [x] Delivery list of ready dishes by table, oldest first
- [x] Tick a dish delivered
- [x] Guest requests with acknowledge and close
- [x] Table list with states
- [x] Open a table and show its code

### Phase 4: desktop app

- [ ] Tauri shell that loads the static admin build
- [ ] Sign-in session kept across restarts
- [ ] Thermal printer setup: find network printers, add USB printers, test print, assign to bills, kitchen stations and code slips
- [ ] ESC/POS printing for bills, receipts, kitchen tickets, code slips and QR sheets
- [ ] Fallback printer per job type when a printer fails
- [ ] Cash drawer kick on cash payments
- [ ] Auto-update through the Tauri updater
- [ ] Windows installer first, then macOS

### Phase 5: mobile admin view

- [ ] Every phase 1 feature in React Native, on the shared `queries` hooks
- [x] Approvals by push notification with approve and reject from the notification
- [x] Phone layouts for the floor, orders and bills
- [x] Print bills through the system print dialog

### Phase 6: stock and purchasing

Each item ships on the web dashboard, the desktop app and the mobile admin view.

- [ ] Stock items with units and conversions
- [ ] Recipes that link menu items to stock quantities
- [ ] Automatic deduction on each sale
- [ ] Stock levels per outlet
- [ ] "Running low" list from minimum levels
- [ ] "To buy" list with suggested quantities
- [ ] Suppliers with contact details and terms
- [ ] Purchase orders emailed to suppliers
- [ ] Receive stock against a purchase order or without one
- [ ] Item cost updates from purchases
- [ ] Stock counts, with a phone layout for counting on the floor
- [ ] Waste log with reasons
- [ ] Variance report
- [ ] Stock value report

### Phase 7: accounts

Each item ships on the web dashboard, the desktop app and the mobile admin view.

- [ ] Payables from supplier bills, with due dates
- [ ] Expenses such as rent and utilities as payables
- [ ] "To pay" list with due and overdue items
- [ ] Record payments in full or in part
- [ ] Due date reminders by email
- [ ] Receivables from bills settled on credit accounts
- [ ] "To collect" list with ageing
- [ ] Email statements and reminders to credit customers
- [ ] Record collections in full or in part
- [ ] Daily clearance per payment method, with differences flagged
- [ ] Bank deposit records for cash
- [ ] Day close that locks the day's bills

### Phase 8: reports

Each item ships on the web dashboard, the desktop app and the mobile admin view.

- [ ] Sales by day, item, category, channel and payment method
- [ ] Comparisons with previous periods
- [ ] Discounts, voids and refunds
- [ ] Kitchen times by station and item
- [ ] Stock use, variance and value
- [ ] Payables and receivables ageing
- [ ] Profit summary: sales minus purchases and expenses
- [ ] End-of-day summary email to the master admin
- [ ] CSV export of every report

### Phase 9: users

Sign-in and profile

- [x] One sign-in screen in the mobile app that routes staff emails to staff views and every other email to the user view
- [x] User sign-in by email code on guest web
- [x] Push permission at first launch of the user view
- [x] Onboarding: name, username, birthday, diet, allergies, likes, ingredients to avoid, party size, seating, occasions, email offers
- [x] Profile and preference editing, notification settings, data export and account deletion
- [x] Allergens field on menu items, on all three admin surfaces

Menu and ordering

- [x] Allergy warnings, default diet filter and liked categories first on the menu
- [x] Allergy line on kitchen tickets and an allergy tag in the waiter view and on the admin floor
- [x] Scan a table from the app, with orders linked to the account
- [x] Order-ahead for pickup now or at a time slot, paid at the counter, with a cap on unpaid value
- [x] Favourites, saved customisations, a usual order and one-tap reorder
- [x] Live order status with a push when pickup is ready

Loyalty

- [x] Loyalty card with tier, progress track and points history
- [x] Member QR for staff to scan at the counter, and lookup by email
- [x] Points on paid bills linked to the user, reversed by credit notes
- [x] Tiers, rewards catalog, birthday reward, challenges, streaks and double-points days, set by the master admin
- [x] Member-only dishes
- [x] Referrals with points for both users
- [x] Bonus points from the master admin
- [x] Redemption of rewards, vouchers and offers at billing
- [x] Collect points from the guest web receipt page by signing in

Bills, offers and gifting

- [x] Every linked bill stored in the user view, with share and save as image
- [x] Offers inbox
- [x] Campaigns on admin surfaces for the master admin and admins: audience, voucher offer, email and push, weekly cap, unsubscribe
- [x] Gift vouchers sent by email
- [x] Wallet button at the top right of the user view header, opening a "coming soon" sheet

Visiting and feedback

- [x] Restaurant info with menu, hours, location, directions, photos and a call button
- [x] Bookings with slots, capacity, seating preference, occasions, reminders and cancellation, no deposit
- [x] Booking calendar on admin surfaces
- [x] Waitlist with live position and an email and push notice when the table is ready
- [x] Pre-orders with time slots and fire time
- [x] Events and special nights with booking
- [x] Rating per order and per dish
- [x] Low-rating alerts to the master admin

### Phase 10: payments

- [ ] PhonePe integration with dynamic QR and webhook confirmation
- [ ] Pay at the table from guest web
- [ ] Card terminal integration, if restaurants ask for it
- [ ] Provider settlement import for daily clearance

### Phase 11: platform console

- [ ] Restaurant and outlet directory
- [ ] Create a restaurant and set its master admin
- [ ] Replace a restaurant's master admin
- [ ] Subscriptions on the placeholder tiers, with invoices
- [ ] Feature flags per restaurant
- [ ] Support session with an audit record the master admin can see
- [ ] Health of the API, email delivery and desktop app versions
- [ ] Menu import from a file or a photo, with review
- [ ] Announcements to master admins

### Throughout

- [ ] Contrast checks, scalable text and reduced motion in every app
- [ ] Usable speed on low-end Android phones
- [ ] Data export for the master admin
- [ ] Several outlets under one restaurant

## Left out for now

These are out of scope until someone decides otherwise.

- Offline mode and the local hub
- Tax authority sync, statutory bill formats and certification
- Phone numbers, SMS and WhatsApp
- Languages other than English, and the Nepali calendar
- Staff approval of guest QR orders
- A live wallet or any stored balance. The user view shows the button as "coming soon"
- Booking deposits and paying in the app before pickup, until Phase 10
- User accounts across more than one restaurant
- PINs for quick switching on shared devices

## Can be added later

These ideas are outside the plan. Each one needs a check against `spec.md` §15 before it gets a phase.

- [ ] Import orders from delivery apps such as Foodmandu, Pathao Food, Swiggy and Zomato, with no rider management
- [ ] Separate prices for dine-in, takeaway and delivery app orders
- [ ] Self-order kiosk on a counter tablet
- [ ] Customer-facing screen at the counter with the bill and the payment QR
- [ ] Each guest at a table pays their own share by QR
- [ ] Combo and set-meal builder
- [ ] Promotion rules such as happy hour and buy one get one
- [ ] Party bookings with set menus and advance payments
- [ ] One menu across outlets with per-outlet overrides
- [ ] Allergen tracking per stock item, shown on guest menus
- [ ] Clock-in, attendance and payroll export
- [ ] Tip recording and tip pooling
- [ ] Waiter delivery times report
- [ ] Sound alerts on the kitchen view
- [ ] Menu engineering report by margin and popularity
- [ ] Prep forecast from past sales
- [ ] Barcode scanning for stock counts and receiving
- [ ] Batch and expiry tracking
- [ ] Stock transfers between outlets and a central kitchen
- [ ] Ask happy guests for a public review
- [ ] Questions about sales answered from the restaurant's own data by Claude
- [ ] Export to accounting software such as Tally
- [ ] Public API and webhooks
- [ ] Public status page
- [ ] A list of tested printers, tablets and phones

## Open items

- [ ] Confirm the QR provider. PhonePe operates in India. The common QR network in Nepal is Fonepay
- [ ] Confirm the spelling of the attribution, "Octate Studio" or "Octet Studio"
- [ ] Decide the real plans and pricing
- [ ] Choose the sending domain for email
- [ ] Rotate the Neon database password before production, because it appeared in a chat log
