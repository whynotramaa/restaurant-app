# Restaurant Platform: Product Specification

Status: Draft v1
Scope: End-to-end restaurant management system (white-label, multi-tenant)

---

## 1. Purpose

A complete system for restaurants to run dine-in service, takeaway, pre-orders, billing, kitchen operations, guest relationships, loyalty, inventory and audit, operated by restaurant staff and owners, and used by guests.

This document defines what exists, who uses it, what each part does, how the flows work, what components are needed, and what is explicitly out of scope. All numeric values, limits, thresholds, colors, fonts and copy are configuration, not part of this spec.

---

## 2. Fixed Decisions

| Area | Decision |
|---|---|
| Pricing model | Monthly subscription per outlet |
| Branding | White label. Guest-facing surfaces carry the restaurant's brand |
| Hardware | Restaurants provide their own devices (phones, tablets, PCs, printers) |
| Payment timing (dine-in) | Pay later (bill at the end) is the default. Pay-first is an optional per-restaurant mode |
| Delivery fleet | Not part of the system |
| Pilot restaurant | Not yet decided |

---

## 3. Surfaces

| # | Surface | Primary users | Form factor |
|---|---|---|---|
| 1 | Owner App | Owner | Mobile |
| 2 | Operations Console (Host / Manager mode) | Manager, Host, Receptionist | Desktop or tablet |
| 3 | Operations Console (Cashier mode) | Cashier | Desktop or tablet |
| 4 | Operations Console (Inventory mode) | Storekeeper | Desktop, tablet or mobile |
| 5 | Staff App (Waiter mode) | Waiter / Captain | Mobile |
| 6 | Staff App (Kitchen / Bar mode) | Kitchen and bar staff | Tablet or large screen |
| 7 | Guest Table Web | Guests seated in the restaurant | Mobile browser, no install |
| 8 | Guest Web (outside the restaurant) | Guests | Mobile browser, no install |
| 9 | Platform Console | Platform team | Desktop (web) |
| 10 | Local Hub (background service) | None directly | Runs on an always-on restaurant device |

Surfaces 2, 3 and 4 are one application with role-based modes.
Surfaces 5 and 6 are one application with role-based modes.

---

## 4. Roles

| Role | Description |
|---|---|
| Platform Admin | Platform team. Manages tenants, subscriptions, support, feature flags |
| Owner | Owns one or more outlets. Full access to their tenant |
| Manager | Runs service. Access within limits set by Owner |
| Host / Receptionist | Seating, reservations, waitlist, table sessions |
| Cashier | Billing, payments, cash drawer, takeaway counter orders |
| Waiter / Captain | Table orders, QR approvals, service requests |
| Kitchen / Bar Staff | Ticket preparation, item availability |
| Storekeeper | Inventory, purchases, stock counts, waste |
| Guest | Diner. Identified by phone number when they choose to |

A user can hold more than one role. Roles are assigned per outlet.

---

## 5. Permissions

Legend: Full = full access. Limited = access within owner-configured limits. Request = can request, needs approval. None = no access.

| Capability | Owner | Manager | Host | Cashier | Waiter | Kitchen | Store | Guest |
|---|---|---|---|---|---|---|---|---|
| View total sales | Full | Limited | None | Own shift | None | None | None | None |
| View costs and margins | Full | Limited | None | None | None | None | Limited | None |
| Seat / open table | Full | Full | Full | None | Full | None | None | None |
| Take orders | Full | Full | Full | Counter only | Full | None | None | With valid table session |
| Approve QR orders | Full | Full | Full | None | Own tables | None | None | None |
| Apply discounts | Full | Limited | None | Limited | Request | None | None | Codes only |
| Void before preparation | Full | Full | None | Full | Request | None | None | None |
| Void after preparation | Full | Request | None | None | None | None | None | None |
| Edit settled bill | Full (logged) | None | None | None | None | None | None | None |
| Reprint bill | Full | Full | None | Limited | None | None | None | None |
| Edit menu and prices | Full | Request | None | None | None | None | None | None |
| Mark item unavailable | Full | Full | Full | None | None | Full | None | None |
| View guest contact details | Full | Full | Limited | Masked | None | None | None | Own only |
| Export guest list | Full | None | None | None | None | None | None | None |
| Inventory and purchases | Full | Limited | None | None | None | Waste log only | Full | None |
| Manage staff and roles | Full | Schedule only | None | None | None | None | None | None |
| Cash drawer open / close | Full | Full | None | Blind count | None | None | None | None |
| Configure outlet settings | Full | None | None | None | None | None | None | None |

Rules:
- Every permission marked Limited or Request is configured by the Owner.
- Every sensitive action records actor, role, device, time and reason.
- Owner actions are also logged.

---

## 6. Core Entities

| Entity | Description |
|---|---|
| Tenant | A restaurant business account |
| Outlet | A physical location under a tenant |
| User | A staff member with roles per outlet |
| Device | A registered device bound to an outlet and a mode |
| Floor / Area | A section of the outlet (indoor, rooftop, bar) |
| Table | A physical table with a QR identifier |
| Table Session | One seating of one party at a table, from seat to close |
| Session Code | Short code generated per Table Session for guest ordering |
| Guest Device Link | A guest phone linked to a Table Session after verification |
| Menu | Menus, categories, items, variants, modifiers, availability windows |
| Station | Kitchen or bar preparation station |
| Order | A set of items placed in one action, linked to a session or counter |
| Order Item | One line, with modifiers, course, seat, status and origin (staff or guest device) |
| Ticket | Station-specific view of order items sent for preparation |
| Bill | Financial document for a session or counter order |
| Payment | A payment against a bill (cash, QR, card, credit, mixed) |
| Credit Account | A named customer ledger for bills settled later |
| Shift | A working period with opening and closing cash |
| Cash Count | Counted amount at close, compared to expected |
| Audit Event | Immutable record of a sensitive action |
| Approval Request | A pending action awaiting a higher role |
| Guest Profile | Guest identity, visits, preferences, tags, consent |
| Loyalty Ledger | Points earned, redeemed and expired per guest |
| Reward | A configurable reward with unlock conditions |
| Voucher / Gift Card | Prepaid or promotional value issued by the restaurant |
| Reservation | A booking for a date, time and party size |
| Waitlist Entry | A queued walk-in or remote guest |
| Pre-order | An order scheduled for a future pickup or arrival time |
| Feedback | Rating and comment linked to a bill |
| Ingredient | Inventory item with unit and conversions |
| Recipe | Mapping of menu item to ingredient quantities |
| Purchase | Supplier bill entry |
| Supplier | Vendor record |
| Stock Count | Periodic physical count |
| Waste Entry | Logged loss with reason |
| Tax Sync Record | Status of each bill's submission to the tax authority |
| Theme | White-label branding configuration per tenant |

---

## 7. State Machines

### 7.1 Table

```
FREE -> RESERVED -> SEATED -> ORDERED <-> SERVED -> BILL_REQUESTED -> PAID -> CLEANING -> FREE
                       ^                                    |
                       |------------- (more orders) --------|
```

- FREE: no active session. Guest ordering disabled. QR shows menu in view-only mode.
- RESERVED: held for a reservation.
- SEATED: active session created. Session Code generated.
- ORDERED / SERVED: items in progress or delivered.
- BILL_REQUESTED: bill requested by staff or guest.
- PAID: bill fully settled. Session closed. Session Code invalidated.
- CLEANING: table being reset.

Operations available on tables: merge, split, transfer to another table, transfer to another waiter.

### 7.2 Order Item

```
DRAFT -> PENDING_APPROVAL -> SENT -> PREPARING -> READY -> SERVED
             |                 |          |
             v                 v          v
          REJECTED          HELD      VOIDED (with reason, approval rules apply)
```

- PENDING_APPROVAL applies only to guest-device orders requiring staff confirmation.
- HELD applies to coursed items not yet fired.

### 7.3 Bill

```
OPEN -> REQUESTED -> PARTIALLY_PAID -> PAID -> SYNCED
                                         |
                                         v
                                   CREDIT_NOTE (refund / correction, linked)
```

A paid bill is never edited or deleted. Corrections create a linked credit note.

### 7.4 Reservation

```
REQUESTED -> CONFIRMED -> REMINDED -> ARRIVED -> SEATED
                 |                       |
                 v                       v
             CANCELLED                NO_SHOW
```

### 7.5 Waitlist Entry

```
JOINED -> NOTIFIED -> SEATED
   |          |
   v          v
 LEFT      EXPIRED
```

### 7.6 Pre-order

```
PLACED -> ACCEPTED -> SCHEDULED -> FIRED -> READY -> COLLECTED / SEATED
   |          |
   v          v
REJECTED   CANCELLED
```

Fire time = target time minus the longest preparation time in the order.

---

## 8. Flows

### 8.1 Seating a Walk-in

1. Host or Waiter selects a FREE table and enters party size.
2. System creates a Table Session, sets table to SEATED, generates a Session Code.
3. Session Code is communicated to the guests (verbally and/or on a printed slip).
4. Table appears on the waiter's list and the floor map with a seated timer.

### 8.2 Waiter-Led Order

1. Waiter opens the table in the Staff App.
2. Adds items, modifiers, seat numbers, notes and courses.
3. Sends the order. Items move to SENT (or HELD for later courses).
4. Tickets route to stations by item configuration.
5. Kitchen marks items READY. Waiter is notified.
6. Waiter marks items SERVED.

### 8.3 Guest QR Order (Table Session Security)

1. Guest scans the table QR.
2. If the table is not SEATED: menu is view-only, ordering is disabled, guest is told to ask staff.
3. If SEATED and the device is already linked to this session: order proceeds.
4. If SEATED and the device is not linked: guest is asked for the Session Code.
5. Wrong code beyond the configured attempt limit: device is blocked for this session and staff are alerted.
6. Correct code: first order from this device enters PENDING_APPROVAL.
7. Waiter (or Host / Manager) receives an approval prompt showing table, items and device identifier.
8. Rejected: device is blocked for this session and the event is logged.
9. Accepted: device becomes a Guest Device Link for this session. Later orders from this device skip approval (configurable).
10. Every order item stores its origin device.
11. On session close, the Session Code and all device links are invalidated.

Per-restaurant configuration:
- Session Code required: on / off
- First-order approval required: on / off
- Pay-first mode: on / off
- Attempt limit before block

### 8.4 Guest Service Requests

1. Guest taps a request (call waiter, water, bill, other configurable requests).
2. Assigned waiter receives a notification. Host console shows the request.
3. Waiter acknowledges. Request is closed when resolved.

### 8.5 Coursing (Hold and Fire)

1. Items are assigned to courses during ordering.
2. First course is sent. Later courses stay HELD.
3. Waiter or Expo fires the next course.
4. Fired items move to SENT and appear on station tickets.

### 8.6 Kitchen Flow

1. Tickets appear on the station screen by station routing.
2. Ticket age is indicated visually by configured time thresholds.
3. Staff can reorder tickets, bump items or full tickets.
4. Expo view shows full table orders and fires held courses.
5. Changes and cancellations appear as prominent alerts on affected tickets.
6. Staff can mark an item unavailable. It becomes unavailable on all surfaces.
7. Pre-orders appear at their fire time.

### 8.7 Billing and Payment

1. Bill is requested by waiter, guest or cashier.
2. Cashier reviews the bill. Each line shows its origin (staff user or guest device).
3. Cashier applies discounts, loyalty redemptions or vouchers within permission.
4. Taxes and service charges are calculated by configuration.
5. Bill can be split by item, by seat, equally or by amount. Bills can be merged.
6. Payment is taken as cash, dynamic QR, card, credit account or a mix.
7. Dynamic QR payments confirm automatically when the payment network confirms.
8. Bill is printed in the configured statutory format.
9. Bill is queued for tax authority sync (when enabled). Sync status is tracked per bill.
10. Table moves to PAID, then CLEANING.

### 8.8 Disputed Items at Billing

1. Guest disputes an item.
2. Cashier sees the item's origin and time.
3. Cashier removes the item with a reason, within permission or via approval.
4. Audit Event is created. Owner is alerted per configuration.

### 8.9 Approvals

1. A user attempts an action above their limit (discount, void after preparation, reprint, refund).
2. System creates an Approval Request with details and reason.
3. Request is sent to eligible approvers (Manager on site, Owner remote) by configuration.
4. Approver accepts or rejects. Requester is notified.
5. Outcome is stored as an Audit Event.

### 8.10 Shift Open and Blind Close

1. Cashier opens a shift and enters opening cash.
2. At close, cashier counts cash without seeing the expected amount.
3. System compares counted vs expected per payment method.
4. Difference is recorded and sent to Owner.

### 8.11 Reservations

1. Guest books on Guest Web or staff create the booking.
2. Capacity rules per time slot and area apply.
3. Optional deposit is collected by configuration.
4. Confirmation and reminders are sent.
5. On arrival, Host seats the reservation, creating a Table Session.
6. Missed reservations are marked NO_SHOW.

### 8.12 Waitlist

1. Guest joins on site (Host entry or QR) or remotely via Guest Web.
2. Guest sees live position and estimated wait.
3. When a table is ready, guest is notified.
4. Guest is seated, or the entry expires after the configured window.

### 8.13 Pre-order

1. Guest selects items and a target time (pickup or arrival).
2. Slot capacity is checked.
3. Optional prepayment by configuration.
4. Restaurant accepts or rejects (automatic or manual by configuration).
5. Order is FIRED at the computed fire time.
6. Guest is notified when ready, or on arrival the order links to their Table Session.

### 8.14 Loyalty

1. Guest identifies by phone number with verification.
2. Points are earned per configured rules on paid bills.
3. Progress toward the next reward is shown with locked and unlocked milestones.
4. Rewards and points have configurable expiry and reset periods.
5. Redemption happens at billing within cashier permission.

### 8.15 Feedback

1. After payment, guest is prompted for a rating and comment.
2. Feedback links to the bill, table, waiter and items.
3. Ratings below the configured threshold alert the Owner.

### 8.16 Inventory

1. Ingredients are defined with units and conversions.
2. Recipes link menu items to ingredient quantities.
3. Sales deduct theoretical usage automatically.
4. Purchases add stock and update ingredient costs.
5. Waste entries reduce stock with a reason.
6. Stock counts record actual quantities.
7. Variance = actual usage minus theoretical usage, reported per ingredient and period.
8. Stock below configured minimum levels triggers alerts and suggested purchase orders.

### 8.17 Staff Lifecycle

1. Owner adds a staff member and assigns roles per outlet.
2. Staff log in on shared or personal devices with per-user credentials.
3. Owner deactivates a staff member. All sessions for that user end immediately.

### 8.18 Device Setup

1. Device is registered to an outlet and assigned a mode.
2. Printers are discovered or added, test-printed and assigned to stations or counters.
3. One device is designated to run the Local Hub.

### 8.19 Offline Operation

1. Staff devices communicate with the Local Hub over the local network.
2. When internet is unavailable, ordering, kitchen, billing and printing continue via the Local Hub.
3. Actions are queued and synced to the cloud when connectivity returns.
4. Conflicts resolve by event ordering. No data is silently overwritten.
5. Tax sync records queue and submit after reconnection.
6. If the Local Hub is unavailable and internet is available, devices connect to the cloud directly.

### 8.20 Tenant Onboarding (Platform)

1. Platform Admin creates a tenant and outlet.
2. Theme (branding) is configured.
3. Menu is imported (manual entry, file or image-to-draft) and reviewed.
4. Tables, areas, stations, roles and staff are created.
5. Devices and printers are set up.
6. Subscription is activated.

---

## 9. Features by Surface

### 9.1 Owner App
- Live overview: sales, covers, average bill, open tables, payment mix
- Comparisons against previous periods
- Live floor view (read-only)
- Alert feed: voids, discounts, comps, reprints, cancellations, cash differences, stock variance, low ratings, failed tax sync
- Approval inbox
- Reports: sales, items, categories, staff, payments, taxes, margins, inventory, guests
- End-of-day summary
- Staff and role management
- Menu and price control
- Outlet switcher
- Settings and subscription

### 9.2 Operations Console: Host / Manager
- Floor map with table states, timers and actions
- Combined reservations, waitlist and walk-in queue
- Table session control (open, close, reset, block device)
- QR order approval
- Menu availability and time-based menus
- Staff on shift and table assignment
- Guest profile preview at seating
- Reservations calendar and capacity
- Approval handling within limits

### 9.3 Operations Console: Cashier
- Open bills and search
- Bill composition with origin per line
- Discounts, vouchers, loyalty redemption
- Split, merge and transfer bills
- Multi-method payments including dynamic QR and credit accounts
- Statutory bill printing and reprint (permission bound)
- Counter, takeaway and phone orders
- Credit notes and refunds via approval
- Shift open and blind close
- Tax sync status per bill

### 9.4 Operations Console: Inventory
- Ingredients, units, conversions
- Recipes
- Purchases and suppliers
- Stock counts
- Waste log
- Variance reports
- Minimum levels and suggested purchase orders

### 9.5 Staff App: Waiter
- My tables and other tables
- Seat table and session code display
- Order entry with modifiers, seats, notes and courses
- Hold and fire courses
- QR order approvals
- Notifications: ready food, guest requests, idle tables, approvals
- Bill request and payment QR display
- Item availability reflected live

### 9.6 Staff App: Kitchen / Bar
- Station tickets with age indicators
- Bump item and ticket
- Reorder tickets
- Expo view and course firing
- All-day item counts
- Change and cancellation alerts
- Mark item unavailable
- Scheduled pre-order tickets
- Large display mode

### 9.7 Guest Table Web
- Branded menu with categories, items, variants, modifiers, dietary and spice indicators
- Language toggle
- Session code entry and session join
- Cart and order placement
- Live item status
- Service requests
- Running bill with origin per line
- Pay at table (when enabled)
- Rating, feedback and loyalty sign-up

### 9.8 Guest Web
- Restaurant page: menu, hours, location, media
- Pre-order with time selection
- Reservations with optional deposit
- Remote waitlist with live position
- Loyalty progress, rewards and history
- Vouchers and gift cards
- Order history and reorder
- Feedback

### 9.9 Platform Console
- Tenants, outlets, users
- Subscriptions and invoicing
- Feature flags per tenant
- Support access with audit
- Health monitoring: hubs, devices, printers, tax sync
- Menu import tooling
- Templates by restaurant type
- Aggregate analytics (non-identifying)
- Announcements to owners

### 9.10 Local Hub
- Local network message relay between staff devices
- Local persistence of orders, tickets, bills and events
- Print job queue
- Sync queue to cloud
- Health reporting to Platform Console

---

## 10. Notifications Catalog

| Event | Recipients |
|---|---|
| New guest order pending approval | Assigned waiter, Host, Manager |
| Wrong session code attempts exceeded | Assigned waiter, Host |
| Food ready | Assigned waiter |
| Guest service request | Assigned waiter, Host |
| Table idle beyond threshold | Assigned waiter, Host |
| Ticket beyond time threshold | Kitchen, Expo, Manager |
| Item marked unavailable | All staff surfaces, guest surfaces update |
| Approval requested | Eligible approvers |
| Approval resolved | Requester |
| Void, discount, comp, reprint | Owner (configurable) |
| Cash difference at close | Owner, Manager |
| Low stock / variance above threshold | Owner, Storekeeper |
| Low rating feedback | Owner, Manager |
| Tax sync failure | Owner, Cashier, Platform |
| Hub or device offline | Owner, Platform |
| Reservation created / changed / reminder | Guest, Host |
| Waitlist table ready | Guest |
| Pre-order accepted / ready | Guest |
| Reward unlocked | Guest |
| End-of-day summary | Owner |

---

## 11. Configuration (Per Tenant / Outlet)

All of the following are configuration, not fixed values:
- Taxes, service charges and rounding rules
- Statutory bill format and tax sync enablement
- Payment methods enabled
- Session code requirement, attempt limit, first-order approval, pay-first mode
- Discount and void limits per role
- Approval routing
- Ticket time thresholds per item or station
- Idle table thresholds
- Station routing per item
- Courses
- Menu availability windows
- Reservation capacity, slot length, deposit rules
- Waitlist expiry
- Pre-order slot capacity, acceptance mode, prepayment
- Loyalty earning, rewards, milestones, expiry and reset periods
- Feedback alert threshold
- Stock minimum levels
- Languages and calendar formats
- Theme (white-label branding)
- Notification preferences per role

---

## 12. Design System Specification

This section defines structure and behavior. Specific colors, fonts, sizes, radii, durations and copy are theme configuration.

### 12.1 Themes
- Default theme: dark canvas with raised surfaces.
- Reward theme: light, warm canvas used for loyalty, rewards, receipts and premium moments.
- Theme switching between default and reward is a deliberate signal of a special moment.
- Each tenant supplies one brand accent. The system derives accessible variants automatically and rejects or adjusts accents that fail contrast requirements.
- Secondary "pop" colors are used only for small chips and highlights.

### 12.2 Token Categories
- Color: canvas, raised surface, subtle line, primary text, muted text, accent, accent variants, pop colors, status colors, reward canvas, reward ink, reward metallic
- Typography roles: display, title, body, label, numeric (tabular)
- Shape: card radius, pill radius, sticker radius, border width
- Space: spacing scale
- Rotation: sticker tilt range
- Motion: durations, easing, reduced-motion behavior
- Elevation: outlines instead of shadows

### 12.3 Typography Voices
Three voices, defined by role:
- Structural voice: headlines, interface text, numbers
- Handwritten voice: section titles, price stickers, badges, decorative display
- Editorial voice: rewards, loyalty, receipts, summaries

Rules:
- A single screen uses no more than two voices.
- Handwritten voice is display-only. It is never used for descriptions, quantities, totals or staff-critical text.
- All voices must support every enabled language and script.

### 12.4 Visual Language
- Illustration layer: line-art drawings for menu items and categories, used when photography is absent.
- Photography: circular crops with thin ring outlines.
- A menu section uses either illustrations or photography, not both.
- Stickers: rotated labels for prices, promotions, tags and badges. A limited number of tilted elements are visible at once.
- Cards: thin outlines, rounded corners, no heavy shadows or gradients.
- Info pills: compact rounded metadata (prep time, spice, dietary).
- Hierarchy: one hero element per screen. Strong contrast between large display text and small labels.

### 12.5 Interaction Patterns
- Sentence filters: filters expressed as a sentence with tappable variable chips.
- Peeking carousels: horizontal lists reveal part of the next item.
- Text-list categories: category list with an accent-highlighted selected row and item count.
- Alternating layouts: featured items alternate media position.
- Gamified progress: milestone track with locked and unlocked nodes, remaining-amount message, reset countdown.
- Fanned cards: reward cards shown tilted and stacked, center card upright.
- Conversational copy: short, lowercase-friendly, human status messages in place of system labels.

### 12.6 Motion
- Stickers appear with a short settle effect.
- Add-to-cart shows the item moving to the cart.
- Order status uses animated illustrations.
- Reward unlock has a celebration moment.
- Haptics on key guest actions.
- All motion is interruptible and respects reduced-motion settings.
- Motion degrades gracefully on low-end devices.

### 12.7 Expression Level per Surface

| Surface | Expression | Included | Excluded |
|---|---|---|---|
| Guest Table Web, Guest Web | Full | All patterns, illustrations, stickers, sentence filters, motion | None beyond global rules |
| Loyalty / Rewards | Full, reward theme | Progress track, fanned cards, editorial voice, celebrations | |
| Owner App | High | Dark theme, hero cards, bold numbers, editorial summaries, sticker-style alert tags | Handwritten voice on numbers and reports |
| Operations Console | Medium | Dark theme, accent-driven table states, outline cards | Tilt, decorative motion during service |
| Staff App: Waiter | Low | Theme colors, structural voice, large touch targets, status colors | Stickers on order flows, handwritten voice |
| Staff App: Kitchen | Minimal | High-contrast structural text, age-based ticket colors | All decoration |

Staff surfaces prioritize legibility at distance and speed under load over decoration.

---

## 13. Component Inventory

### 13.1 Shared
- App shell, navigation, mode switcher
- Buttons (primary, secondary, ghost, destructive)
- Inputs, selectors, steppers, toggles, PIN pad
- Cards (outline, accent block, hero)
- Pills and chips (info, filter, status)
- Stickers and badges
- Lists and data tables
- Tabs and text-list category selector
- Carousels (peeking)
- Modals, sheets, toasts, banners
- Empty, loading, error and offline states
- Approval prompt
- Audit trail viewer
- Notification center
- Date and time pickers supporting configured calendars
- Language switcher
- Theme provider

### 13.2 Guest
- Branded header with table context
- Promo carousel
- Sentence filter
- Category list
- Menu item card (illustrated / photo variants)
- Item detail with modifiers
- Cart and cart drawer
- Session code entry
- Live order status tracker
- Service request bar
- Running bill
- Payment QR view
- Rating and feedback form
- Loyalty progress track
- Reward card (fanned stack)
- Voucher and gift card views
- Reservation booking flow
- Waitlist position view
- Pre-order time and slot picker

### 13.3 Waiter
- My tables list with timers
- Table detail with session code
- Fast order pad (search, favorites, modifiers, seats, notes, courses)
- Course hold / fire controls
- QR approval card
- Notification stream
- Bill request action

### 13.4 Kitchen / Bar
- Ticket card with age indicator
- Ticket grid with manual ordering
- Expo table view
- All-day count panel
- Change / cancel alert overlay
- Availability toggle

### 13.5 Operations Console
- Floor map editor and live view
- Table state tile with actions
- Reservation / waitlist / walk-in queue
- Reservation calendar
- Guest profile preview
- Bill composer with line origins
- Split / merge interface
- Payment panel
- Shift open / blind count panel
- Tax sync status indicator
- Inventory: ingredient list, recipe builder, purchase entry, stock count, waste log, variance report

### 13.6 Owner
- KPI hero card
- Comparison chips
- Alert feed with tagged events
- Approval inbox
- Report views and charts
- End-of-day summary card
- Staff and role editor
- Outlet switcher

### 13.7 Platform
- Tenant directory
- Subscription and invoice manager
- Feature flag editor
- Support session launcher with audit
- Health dashboard
- Menu import review
- Template library
- Announcement composer

---

## 14. Non-Functional Requirements

- Multi-tenant with strict tenant data isolation
- Offline-capable in-restaurant operation through the Local Hub
- Immutable audit trail. No hard deletes of financial or audit records
- Statutory compliance: certified bill formats, tax authority sync, statutory books, local and international date formats
- Localization: multiple languages and scripts, local calendar support
- Device support: low-end mobile devices, tablets, desktop browsers, common thermal printers over USB, network and Bluetooth
- Per-user authentication on shared devices, with instant revocation
- Guest data ownership by the tenant. Cross-tenant guest linking does not occur
- Consent capture for guest marketing communication
- Accessibility: contrast enforcement, scalable text, reduced motion
- Data export available to tenants

---

## 15. Will Not Be

- No in-house delivery fleet or rider management
- No live stored-value wallet yet. The user view shows the wallet as "coming soon" (see `plan.md`)
- No cross-tenant guest network or shared guest identity across restaurants
- No separate store-listed native app per restaurant. Users get a view inside the one mobile app (see `plan.md`)
- No marketplace or discovery listing of restaurants
- No deletion or silent editing of paid bills, voids or audit events
- No guest ordering on tables without an active session
- No decorative styling on kitchen surfaces
- No handwritten voice on staff-critical or financial text
- No hardware sold or bundled by the platform
- No use of one tenant's data for another tenant's marketing

---

## 16. Platform-Side Capabilities

- Monthly subscription billing per outlet
- Feature flags enabling modules per tenant
- Usage-based add-ons (messaging credits, online ordering fees, compliance module) as configuration
- Aggregate, non-identifying analytics across tenants
- Configurable platform attribution on guest-facing surfaces
- Data export for tenants

---

## 17. Open Items

- Pilot restaurant selection
- Subscription plan composition and module mapping
- Tax authority certification process and timeline
- Messaging channels and sender identity rules
- Platform attribution placement in white-label surfaces
