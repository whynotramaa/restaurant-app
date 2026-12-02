import type { TableState } from '@resto/domain'

export type Role = 'master_admin' | 'admin' | 'kitchen_admin' | 'waiter'
export type PersonStatus = 'active' | 'invited' | 'revoked' | 'expired'
export type Person = { id: string; name: string; email: string; roles: Role[]; status: PersonStatus; invitedAt: string; lastActive?: string }

export type Settings = {
  restaurant: string
  logo?: string
  outlet: string
  address: string
  phone: string
  email: string
  currency: 'NPR' | 'INR'
  timezone: string
  serviceChargeBps: number
  taxBps: number
  roundTo: number
  discountLimitBps: number
  codeLength: number
  attemptLimit: number
  opensAt: string
  closesAt: string
  lowRatingThreshold: number
  payableReminderDays: number
  pointsPer100: number
  accent: string
  orderAheadCap: number
}

export type Area = { id: string; name: string }
export type TableShape = 'round' | 'square' | 'long'
export type GuestRequestKind = 'water' | 'waiter' | 'bill'
export type DiningTable = {
  id: string
  label: string
  areaId: string
  seats: number
  shape: TableShape
  x: number
  y: number
  rot?: number
  state: TableState
  code?: string
  seatedAt?: string
  guests?: number
  tabId?: string
  request?: { kind: GuestRequestKind; at: string; acked?: boolean }
  reservedFor?: string
  server?: string
}

export type Station = { id: string; name: string; warnMin: number; lateMin: number }
export type Category = { id: string; name: string; order: number }
export type ModOption = { id: string; name: string; price: number }
export type ModGroup = { id: string; name: string; min: number; max: number; options: ModOption[] }
export type Diet = 'veg' | 'nonveg'
export type Art = 'momo' | 'thukpa' | 'chiya' | 'thali' | 'sekuwa' | 'lassi' | 'sel' | 'plate' | 'bell' | 'ticket'
export type MenuItem = {
  id: string
  name: string
  categoryId: string
  price: number
  cost: number
  diet: Diet
  spice: number
  prepMin: number
  stationId: string
  available: boolean
  description: string
  modGroupIds: string[]
  art: Art
  tint: 'butter' | 'rose' | 'sky' | 'mint' | 'lilac'
  popular?: boolean
  allergens?: Allergen[]
  contains?: string[]
  memberOnly?: boolean
}

export type LineState = 'held' | 'sent' | 'preparing' | 'ready' | 'served' | 'voided'
export type Origin = { kind: 'guest'; device: string } | { kind: 'staff'; name: string }
export type KitchenAlert = { kind: 'cancelled'; by: string; at: string; acked?: boolean }
export type Line = { id: string; itemId: string; name: string; qty: number; price: number; mods?: string; note?: string; course?: number; state: LineState; origin: Origin; at: string; allergy?: string; voidReason?: string; startedAt?: string; readyAt?: string; alert?: KitchenAlert }
export type PayMethod = 'cash' | 'card' | 'qr' | 'credit'
export type Payment = { id: string; method: PayMethod; amount: number; at: string; by: string; ref?: string; customerId?: string }
export type Channel = 'dine_in' | 'counter' | 'takeaway' | 'phone'
export type TabStatus = 'open' | 'requested' | 'partially_paid' | 'paid' | 'voided'
export type Discount = { kind: 'percent'; bps: number; reason: string; by: string } | { kind: 'flat'; amount: number; reason: string; by: string }
export type Tab = {
  id: string
  no: number
  billNo?: number
  kind: 'bill' | 'credit_note'
  refOf?: string
  channel: Channel
  tableId?: string
  tableLabel?: string
  guests: number
  name?: string
  openedAt: string
  closedAt?: string
  lines: Line[]
  discount?: Discount
  payments: Payment[]
  status: TabStatus
  createdBy: string
  guestId?: string
  userId?: string
  pickupAt?: string
  receiptKey?: string
  pointsPosted?: number
  offer?: { userId: string; offerId: string; code: string }
}

export type Shift = { id: string; openedAt: string; openedBy: string; float: number; closedAt?: string; closedBy?: string; counted?: number; expected?: number; note?: string }
export type ClearMethod = 'cash' | 'card' | 'qr'
export type ClearanceLine = { method: ClearMethod; recorded: number; actual?: number; status: 'pending' | 'cleared' | 'flagged'; note?: string }
export type Deposit = { id: string; amount: number; bank: string; ref: string; at: string; by: string }
export type Clearance = { date: string; lines: ClearanceLine[]; deposits: Deposit[]; closed: boolean; closedBy?: string; closedAt?: string }

export type DaySummary = { date: string; sales: number; bills: number; covers: number; discounts: number; voids: number; byMethod: Record<PayMethod, number>; byChannel: Record<Channel, number>; items: Record<string, number>; hours: number[] }

export type StockItem = { id: string; name: string; unit: string; group: string; onHand: number; min: number; par: number; cost: number; supplierId: string; countedAt?: string }
export type Supplier = { id: string; name: string; contact: string; phone: string; email: string; termsDays: number; supplies: string }
export type POStatus = 'draft' | 'sent' | 'partly_received' | 'received' | 'cancelled'
export type POLine = { stockId: string; qty: number; received: number; cost: number }
export type PurchaseOrder = { id: string; no: number; supplierId: string; status: POStatus; createdAt: string; sentAt?: string; expectedAt: string; lines: POLine[]; note?: string; payableId?: string }
export type Waste = { id: string; stockId: string; qty: number; reason: string; at: string; by: string }
export type StockCount = { id: string; at: string; by: string; lines: { stockId: string; expected: number; counted: number }[] }

export type PayableCategory = 'rent' | 'utilities' | 'salaries' | 'supplier' | 'maintenance' | 'marketing' | 'subscription' | 'other'
export type OutPayment = { id: string; amount: number; method: 'cash' | 'bank' | 'qr'; at: string; by: string; ref?: string }
export type Payable = { id: string; vendor: string; category: PayableCategory; description: string; amount: number; issuedAt: string; dueAt: string; payments: OutPayment[]; supplierId?: string }
export type CreditCustomer = { id: string; name: string; contact: string; email: string; phone: string; limit: number }
export type Receivable = { id: string; customerId: string; billNo: number; amount: number; issuedAt: string; dueAt: string; collections: OutPayment[]; lastReminder?: string }

export type Guest = { id: string; name: string; email: string; phone?: string; visits: number; spend: number; points: number; lastVisit: string; firstVisit: string; tags: string[]; consent: boolean; notes?: string }
export type Feedback = { id: string; guest: string; rating: number; comment: string; at: string; table: string; resolved?: boolean; userId?: string; billNo?: number; dishes?: Record<string, number> }
export type BookingStatus = 'requested' | 'confirmed' | 'arrived' | 'seated' | 'cancelled' | 'no_show'
export type Booking = { id: string; name: string; email: string; party: number; at: string; tableId?: string; status: BookingStatus; note?: string; userId?: string; seating?: Seating; occasion?: string; preorder?: { itemId: string; qty: number }[]; specialId?: string; reminderId?: string }
export type WaitParty = { id: string; name: string; party: number; joinedAt: string; quoted: number; status: 'waiting' | 'notified' | 'seated' | 'left'; userId?: string }

export type Allergen = 'peanuts' | 'tree_nuts' | 'dairy' | 'gluten' | 'egg' | 'soy' | 'sesame' | 'shellfish' | 'fish'
export type DinerDiet = 'veg' | 'nonveg' | 'eggetarian' | 'vegan' | 'jain' | 'halal' | 'no_onion_garlic'
export type Seating = 'any' | 'window' | 'outdoor' | 'quiet' | 'rooftop'
export type PointsEntry = { id: string; at: string; points: number; reason: string; billNo?: number }
export type OfferKind = 'item' | 'percent' | 'flat'
export type Offer = { id: string; title: string; body: string; code: string; kind: OfferKind; value: number; itemId?: string; source: 'reward' | 'campaign' | 'gift' | 'birthday' | 'welcome'; at: string; expiresAt: string; usedAt?: string; seen?: boolean }
export type Occasion = { label: string; date: string }
export type User = {
  id: string
  email: string
  name: string
  username: string
  birthday?: string
  birthYear?: number
  diet: DinerDiet
  allergies: Allergen[]
  allergyNote?: string
  likes: string[]
  spice: number
  drinks: string[]
  avoid: string[]
  party: number
  seating: Seating
  occasions: Occasion[]
  emailOffers: boolean
  push: { orders: boolean; bookings: boolean; offers: boolean }
  onboarded: boolean
  joinedAt: string
  points: number
  ledger: PointsEntry[]
  favourites: string[]
  usual?: { itemId: string; qty: number; mods?: string; extra: number }[]
  saved?: Record<string, { options: string[]; note?: string }>
  bills: Tab[]
  offers: Offer[]
  referralCode: string
  referredBy?: string
  challengesDone: string[]
  rated: number[]
}
export type Tier = { id: string; name: string; from: number; rate: number }
export type Reward = { id: string; name: string; points: number; kind: OfferKind; value: number; itemName?: string; art: string }
export type Challenge = { id: string; title: string; body: string; target: number; bonus: number; kind: 'visits' | 'category' | 'item'; ref?: string }
export type Loyalty = { tiers: Tier[]; rewards: Reward[]; challenges: Challenge[]; doubleDays: number[]; welcome: number; referral: number; streak: { weeks: number; bonus: number } }
export type AudienceKind = 'all' | 'recent' | 'lapsed' | 'birthday' | 'tier' | 'diet' | 'likes'
export type Audience = { kind: AudienceKind; ref?: string }
export type Campaign = { id: string; title: string; body: string; audience: Audience; kind: OfferKind; value: number; itemId?: string; days: number; at: string; by: string; reached: number; skipped: number }
export type Special = { id: string; title: string; body: string; at: string; art: Art; seats: number }
export type GuestLink = { device: string; tableId: string; tabId?: string; attempts: number; blocked?: boolean; at: string }

export type ApprovalKind = 'discount' | 'void' | 'refund'
export type Approval = { id: string; kind: ApprovalKind; at: string; by: string; title: string; detail: string; reason: string; amount: number; status: 'pending' | 'approved' | 'rejected'; decidedBy?: string; decidedAt?: string; tabId?: string; lineId?: string; bps?: number }

export type AuditEvent = { id: string; at: string; actor: string; role: Role | 'system'; action: string; target: string; detail?: string; reason?: string; device: string }
export type Notice = { id: string; at: string; kind: 'approval' | 'cash' | 'stock' | 'payable' | 'rating' | 'void' | 'request' | 'system'; title: string; body: string; href: string; read: boolean }

export type State = {
  version: number
  seededOn: string
  session?: { personId: string; at: string }
  settings: Settings
  people: Person[]
  areas: Area[]
  tables: DiningTable[]
  stations: Station[]
  categories: Category[]
  modGroups: ModGroup[]
  menu: MenuItem[]
  tabs: Tab[]
  nextOrderNo: number
  nextBillNo: number
  shifts: Shift[]
  clearances: Clearance[]
  history: DaySummary[]
  stock: StockItem[]
  suppliers: Supplier[]
  pos: PurchaseOrder[]
  nextPoNo: number
  waste: Waste[]
  counts: StockCount[]
  payables: Payable[]
  customers: CreditCustomer[]
  receivables: Receivable[]
  guests: Guest[]
  feedback: Feedback[]
  bookings: Booking[]
  waitlist: WaitParty[]
  approvals: Approval[]
  events: AuditEvent[]
  notices: Notice[]
  ticketOrder: Record<string, string[]>
  users: User[]
  userSession?: { userId: string; at: string }
  apiToken?: string
  specials: Special[]
  loyalty: Loyalty
  campaigns: Campaign[]
  guestLinks: GuestLink[]
}
