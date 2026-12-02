# Puzzles mobile

The Expo app with four views on one install: kitchen, waiter, admin and user. It shares its data layer with the web dashboard through `packages/core` and its design values through `packages/tokens`.

## Run it

```
pnpm install
pnpm -F @resto/mobile start
```

The app uses native modules (MMKV, Reanimated, Gesture Handler, the camera, view capture), so it needs a development build rather than Expo Go:

```
pnpm -F @resto/mobile ios
pnpm -F @resto/mobile android
```

Copy `apps/mobile/.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to the deployed admin site so sign-in codes go out by email. Without it, the app falls back to the demo code `563051`, the same as the web.

## Who sees what

| Role | View |
|---|---|
| Kitchen admin | Kitchen: tickets by station, bump, fire, all-day counts, availability, waste |
| Waiter | Waiter: dishes to deliver, guest requests, tables and session codes |
| Admin, owner | Admin: every page of the web dashboard, rebuilt for phones |
| Anyone else | User: menu, orders, visits, rewards, offers and their profile |

Staff and users sign in on the same screen. An email that belongs to a staff member opens that person's staff view. Any other email opens the user view. A person with several staff roles picks a view after sign-in and can switch from the account sheet.

## The user view

A new user goes through onboarding once, one question per screen: name, username, an age dial, birthday wheels, diet, allergies, the dishes and drinks they love, heat, what they skip, party size, seating, a date to remember, a referral code and email offers. The welcome points land at the end.

The four tabs are Home, Menu, Orders and Visit, with Me behind the avatar:

- **Home** shows the month's visits, picks based on their taste, and the points ring that opens rewards.
- **Menu** filters by their diet, puts liked categories first and marks allergens in red. The dish sheet keeps choices for next time when they ask it to.
- **Orders** tracks live orders stage by stage and keeps every paid bill.
- **Visit** books tables and events, joins the waitlist and pre-orders.

Preferences open the same onboarding screens one at a time, so every answer can change later. The wallet at the top right is a "coming soon" sheet.

Admins see the user side through the member card on a bill (scan the member QR or search by email, then apply an offer), Campaigns, Events and, for the owner, Loyalty.

## Email

Booking confirmations and cancellations, booking reminders (sent 3 hours before), table-ready calls from the waitlist and campaign offers go out through `api/notify.ts` with Resend. Signing in with an emailed code gives the device a 30-day session for this. Each email shows a toast when it is sent or when it fails, with the reason. Campaign, waitlist and booking confirmation emails need a staff email: the seeded staff accounts by default, or the `STAFF_EMAILS` list on Vercel. Demo-code sign-ins cannot send email.

## The guest web

`apps/guest` is served at `/guest` on the same Vercel deployment as the admin, so `https://restaurant-app-mu-kohl.vercel.app/guest` is the diner site. The root `vercel.json` builds both and copies the guest output into the admin output.

## Local only until the API ships

There is no shared API yet. Each device keeps its own copy of the Puzzles demo data in MMKV, seeded the same way the web seeds `localStorage`. An order placed on one phone does not reach another phone or the web.

When the Hono API from `plan.md` exists, the read and write functions in `packages/core/src/store.ts` change to call it, and both the web and this app pick that up. Push notifications are local for now; `src/lib/notify.ts` is the one file the API replaces.

## Layout

- `src/app/`: routes (Expo Router)
- `src/components/`: the Mise component kit for React Native
- `src/views/`: screen pieces per view
- `src/lib/`: storage, session, notifications, hooks
- `assets/fonts/`: Haffer XH and Season Mix, converted from the web's woff2 files
- `assets/logo.svg`: the source for the app icon, splash and favicon
