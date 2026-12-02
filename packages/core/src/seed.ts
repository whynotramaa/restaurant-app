import { newId, computeBill } from '@resto/domain'
import type { Allergen, Art, AuditEvent, Booking, Category, Channel, Clearance, CreditCustomer, DaySummary, DiningTable, Feedback, Guest, Line, MenuItem, ModGroup, Notice, Payable, PayableCategory, PayMethod, Person, PurchaseOrder, Receivable, Shift, State, StockItem, Supplier, Tab, Waste, Approval, Station, StockCount, WaitParty, User, Special, Offer, PointsEntry, Loyalty } from './types'

export const STATE_VERSION = 11

export const LOYALTY: Loyalty = {
  tiers: [
    { id: 'regular', name: 'Regular', from: 0, rate: 1 },
    { id: 'gold', name: 'Gold', from: 300, rate: 1.25 },
    { id: 'black', name: 'Black', from: 1000, rate: 1.5 },
  ],
  rewards: [
    { id: 'rw-chiya', name: 'A masala chiya', points: 40, kind: 'item', value: 0, itemName: 'Masala chiya', art: 'chiya' },
    { id: 'rw-dhau', name: 'A juju dhau', points: 80, kind: 'item', value: 0, itemName: 'Juju dhau', art: 'lassi' },
    { id: 'rw-momo', name: 'A plate of chicken momo', points: 150, kind: 'item', value: 0, itemName: 'Chicken steam momo', art: 'momo' },
    { id: 'rw-ten', name: '10% off a bill', points: 250, kind: 'percent', value: 1000, art: 'ticket' },
    { id: 'rw-500', name: 'रू 500 off a bill', points: 400, kind: 'flat', value: 50_000, art: 'thali' },
  ],
  challenges: [
    { id: 'ch-visits', title: 'Three visits this month', body: 'Come in three times before the month ends.', target: 3, bonus: 30, kind: 'visits' },
    { id: 'ch-thakali', title: 'Try a Thakali set', body: 'Order any Thakali set this month.', target: 1, bonus: 20, kind: 'category', ref: 'thakali' },
    { id: 'ch-chiya', title: 'Chiya regular', body: 'Drink five masala chiya this month.', target: 5, bonus: 15, kind: 'item', ref: 'Masala chiya' },
  ],
  doubleDays: [2],
  welcome: 50,
  referral: 50,
  streak: { weeks: 4, bonus: 100 },
}

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r = (n: number) => Math.round(n * 100)
const DAY = 86_400_000
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

type ItemSeed = [name: string, cat: string, price: number, diet: 'v' | 'n', spice: number, prep: number, station: string, art: Art, desc: string, weight: number, mods?: string[]]

const ITEMS: ItemSeed[] = [
  ['Chicken steam momo', 'momo', 280, 'n', 1, 12, 'momo', 'momo', 'Ten hand-folded dumplings with timur tomato achar.', 10, ['m-style', 'm-achar']],
  ['Buff steam momo', 'momo', 260, 'n', 1, 12, 'momo', 'momo', 'The Kathmandu classic, juicy buffalo mince with ginger and onion.', 12, ['m-style', 'm-achar']],
  ['Veg steam momo', 'momo', 220, 'v', 1, 12, 'momo', 'momo', 'Cabbage, carrot, paneer and spring onion.', 6, ['m-style', 'm-achar']],
  ['Jhol momo, chicken', 'momo', 320, 'n', 2, 14, 'momo', 'momo', 'Steamed momo in a warm sesame-tomato broth.', 9, ['m-achar']],
  ['C momo, buff', 'momo', 340, 'n', 3, 15, 'momo', 'momo', 'Fried momo tossed in a hot chilli and capsicum sauce.', 7],
  ['Kothey momo, chicken', 'momo', 300, 'n', 1, 15, 'momo', 'momo', 'Pan-fried on one side until crisp.', 5, ['m-achar']],
  ['Paneer momo', 'momo', 260, 'v', 1, 12, 'momo', 'momo', 'Fresh paneer with coriander and green chilli.', 4, ['m-style']],
  ['Thakali khana set, veg', 'thakali', 550, 'v', 1, 18, 'hot', 'thali', 'Rice, dal, gundruk, seasonal tarkari, saag, achar and papad. Refills on rice and dal.', 6],
  ['Thakali khana set, chicken', 'thakali', 750, 'n', 1, 18, 'hot', 'thali', 'The full Thakali set with a local chicken curry.', 7],
  ['Thakali khana set, mutton', 'thakali', 950, 'n', 2, 20, 'hot', 'thali', 'The full Thakali set with slow-cooked mutton.', 4],
  ['Dhido set', 'thakali', 480, 'v', 1, 20, 'hot', 'thali', 'Buckwheat dhido with gundruk soup, ghee and achar.', 2],
  ['Samay baji', 'newari', 450, 'n', 2, 12, 'hot', 'plate', 'Beaten rice, choila, bara, egg, aloo tama, bhatmas and greens.', 4],
  ['Buff choila', 'newari', 380, 'n', 3, 14, 'tandoor', 'sekuwa', 'Smoked buffalo with mustard oil, fenugreek and timur.', 6],
  ['Bara with egg', 'newari', 180, 'n', 0, 10, 'hot', 'plate', 'Lentil pancake topped with a fried egg.', 4],
  ['Chatamari, chicken', 'newari', 300, 'n', 1, 12, 'hot', 'plate', 'Thin rice crepe with minced chicken and egg.', 3],
  ['Yomari', 'newari', 150, 'v', 0, 15, 'momo', 'momo', 'Steamed rice dumpling with chaku and sesame.', 2],
  ['Aloo tama bodi', 'newari', 260, 'v', 1, 10, 'hot', 'thukpa', 'Potato, bamboo shoot and black-eyed beans in a sour broth.', 2],
  ['Chicken thukpa', 'soups', 320, 'n', 1, 12, 'hot', 'thukpa', 'Hand-pulled noodles in a rich chicken broth.', 6],
  ['Veg thukpa', 'soups', 260, 'v', 1, 12, 'hot', 'thukpa', 'Noodles, greens and vegetables in a light broth.', 3],
  ['Thenthuk, buff', 'soups', 300, 'n', 1, 14, 'hot', 'thukpa', 'Hand-torn noodles in a Tibetan-style broth.', 3],
  ['Mushroom soup', 'soups', 240, 'v', 0, 10, 'hot', 'thukpa', 'Creamy mushroom with black pepper.', 2],
  ['Buff chowmein', 'noodles', 240, 'n', 1, 10, 'hot', 'plate', 'Wok-fried noodles with buff, cabbage and soy.', 7],
  ['Veg chowmein', 'noodles', 200, 'v', 1, 10, 'hot', 'plate', 'Wok-fried noodles with vegetables.', 4],
  ['Chicken fried rice', 'noodles', 280, 'n', 1, 10, 'hot', 'plate', 'Jeera rice wok-tossed with chicken and egg.', 5],
  ['Wai wai sadeko', 'starters', 180, 'v', 2, 6, 'hot', 'plate', 'Crushed instant noodles with onion, tomato, lemon and chilli.', 4],
  ['Chicken sekuwa', 'starters', 450, 'n', 2, 18, 'tandoor', 'sekuwa', 'Charcoal-grilled chicken marinated in timur and mustard oil.', 8],
  ['Buff sukuti', 'starters', 480, 'n', 3, 10, 'hot', 'sekuwa', 'Dried buffalo meat tossed with onion and chilli.', 5],
  ['Aloo sadeko', 'starters', 220, 'v', 2, 6, 'hot', 'plate', 'Boiled potatoes in a sesame, chilli and lemon dressing.', 4],
  ['Chicken chilli', 'starters', 450, 'n', 3, 12, 'hot', 'plate', 'Crispy chicken in a hot capsicum glaze.', 7],
  ['Paneer chilli', 'starters', 420, 'v', 2, 12, 'hot', 'plate', 'Paneer tossed with onion, capsicum and soy.', 3],
  ['Peanut sadeko', 'starters', 200, 'v', 2, 5, 'hot', 'plate', 'Roasted peanuts with onion, chilli and lemon.', 3],
  ['Butter chicken', 'indian', 650, 'n', 1, 16, 'hot', 'thali', 'Tandoori chicken in a buttery tomato and fenugreek gravy.', 8, ['c-spice']],
  ['Paneer butter masala', 'indian', 520, 'v', 1, 14, 'hot', 'thali', 'Paneer in a creamy tomato gravy.', 6, ['c-spice']],
  ['Dal makhani', 'indian', 420, 'v', 0, 12, 'hot', 'thali', 'Black lentils slow-cooked overnight with butter and cream.', 6],
  ['Chana masala', 'indian', 360, 'v', 2, 12, 'hot', 'thali', 'Chickpeas in an onion, tomato and dry mango gravy.', 3, ['c-spice']],
  ['Mutton rogan josh', 'indian', 850, 'n', 2, 18, 'hot', 'thali', 'Kashmiri-style mutton with fennel and Kashmiri chilli.', 3, ['c-spice']],
  ['Chicken biryani', 'indian', 580, 'n', 2, 20, 'hot', 'thali', 'Dum-cooked basmati with chicken, saffron and fried onion. Raita on the side.', 7],
  ['Veg biryani', 'indian', 450, 'v', 1, 20, 'hot', 'thali', 'Dum-cooked basmati with vegetables and paneer.', 3],
  ['Chicken tikka', 'tandoor', 620, 'n', 2, 18, 'tandoor', 'sekuwa', 'Boneless chicken in yoghurt and spice, from the clay oven.', 5],
  ['Tandoori chicken, half', 'tandoor', 650, 'n', 2, 22, 'tandoor', 'sekuwa', 'Half bird on the bone with mint chutney.', 4],
  ['Paneer tikka', 'tandoor', 520, 'v', 1, 16, 'tandoor', 'sekuwa', 'Paneer, capsicum and onion from the clay oven.', 3],
  ['Butter naan', 'breads', 120, 'v', 0, 6, 'tandoor', 'sel', 'Soft leavened bread with butter.', 12],
  ['Garlic naan', 'breads', 150, 'v', 0, 6, 'tandoor', 'sel', 'Naan with garlic and coriander.', 9],
  ['Tandoori roti', 'breads', 60, 'v', 0, 5, 'tandoor', 'sel', 'Whole wheat bread from the clay oven.', 8],
  ['Laccha paratha', 'breads', 110, 'v', 0, 7, 'tandoor', 'sel', 'Flaky layered whole wheat bread.', 4],
  ['Sel roti with aloo', 'breads', 160, 'v', 1, 8, 'hot', 'sel', 'Sweet rice-flour rings with spiced potato.', 3],
  ['Juju dhau', 'desserts', 220, 'v', 0, 2, 'cold', 'lassi', 'The king of curd from Bhaktapur, served chilled.', 4],
  ['Gulab jamun', 'desserts', 180, 'v', 0, 3, 'cold', 'plate', 'Two warm milk dumplings in rose syrup.', 4],
  ['Kheer', 'desserts', 200, 'v', 0, 2, 'cold', 'lassi', 'Rice pudding with cardamom and nuts.', 2],
  ['Rasmalai', 'desserts', 240, 'v', 0, 2, 'cold', 'plate', 'Soft paneer discs in saffron milk.', 2],
  ['Masala chiya', 'drinks', 80, 'v', 0, 4, 'bar', 'chiya', 'Milk tea with ginger, cardamom and clove.', 14],
  ['Black tea', 'drinks', 50, 'v', 0, 3, 'bar', 'chiya', 'Ilam black tea.', 5],
  ['Sweet lassi', 'drinks', 220, 'v', 0, 3, 'bar', 'lassi', 'Thick yoghurt drink.', 5],
  ['Mango lassi', 'drinks', 260, 'v', 0, 3, 'bar', 'lassi', 'Yoghurt with Alphonso mango pulp.', 5],
  ['Cold coffee', 'drinks', 280, 'v', 0, 4, 'bar', 'lassi', 'Blended with milk and ice cream.', 4],
  ['Fresh lime soda', 'drinks', 150, 'v', 0, 3, 'bar', 'lassi', 'Sweet, salted or mixed.', 6],
  ['Mineral water', 'drinks', 40, 'v', 0, 1, 'bar', 'lassi', '1 litre bottle.', 9],
  ['Coke', 'drinks', 100, 'v', 0, 1, 'bar', 'lassi', '330 ml can.', 6],
  ['Gorkha beer, 650 ml', 'bar', 650, 'v', 0, 1, 'bar', 'lassi', 'Local lager, served cold.', 6],
  ['Everest beer, 650 ml', 'bar', 700, 'v', 0, 1, 'bar', 'lassi', 'Local lager, served cold.', 4],
  ['Tongba', 'bar', 450, 'v', 0, 5, 'bar', 'chiya', 'Warm fermented millet in a wooden vessel, refilled with hot water.', 3],
  ['Khukri rum, 30 ml', 'bar', 250, 'v', 0, 1, 'bar', 'lassi', 'Nepal\'s dark rum. Neat, with coke or with hot water.', 4],
  ['Aila, 30 ml', 'bar', 200, 'v', 0, 1, 'bar', 'chiya', 'Newari rice spirit, served warm.', 2],
  ['Mutton biryani', 'indian', 850, 'n', 2, 25, 'hot', 'thali', 'Dum-cooked basmati layered with slow-cooked mutton, saffron and mint. Raita on the side.', 8],
  ['Chicken tikka masala', 'indian', 620, 'n', 2, 16, 'hot', 'thali', 'Charred chicken tikka in a smoky onion and tomato masala.', 7, ['c-spice']],
  ['Palak paneer', 'indian', 480, 'v', 1, 14, 'hot', 'thali', 'Paneer in a smooth spinach gravy with garlic.', 5, ['c-spice']],
  ['Kadai chicken', 'indian', 600, 'n', 3, 16, 'hot', 'thali', 'Chicken with capsicum, onion and crushed coriander seed.', 4, ['c-spice']],
  ['Malai kofta', 'indian', 520, 'v', 0, 16, 'hot', 'thali', 'Paneer and potato dumplings in a cashew cream gravy.', 3],
  ['Dal tadka', 'indian', 320, 'v', 1, 10, 'hot', 'thali', 'Yellow lentils tempered with cumin, garlic and dried chilli.', 6],
  ['Fish curry', 'indian', 720, 'n', 2, 18, 'hot', 'thali', 'River fish in a mustard and tomato curry.', 3],
  ['Prawn masala', 'indian', 950, 'n', 2, 16, 'hot', 'thali', 'Prawns in a coastal onion, tomato and coconut masala.', 3],
  ['Chole bhature', 'indian', 380, 'v', 2, 12, 'hot', 'thali', 'Spiced chickpeas with two puffed fried breads.', 5],
  ['Masala dosa', 'indian', 340, 'v', 1, 12, 'hot', 'plate', 'Crisp rice crepe with spiced potato, sambar and coconut chutney.', 5],
  ['Pav bhaji', 'indian', 300, 'v', 2, 10, 'hot', 'plate', 'Buttery mashed vegetable curry with two toasted buns.', 4],
  ['Samosa, two pieces', 'starters', 120, 'v', 1, 6, 'hot', 'plate', 'Crisp pastry with spiced potato and peas, with tamarind chutney.', 9],
  ['Pani puri', 'starters', 180, 'v', 2, 5, 'hot', 'plate', 'Hollow puris with spiced potato and tangy mint water.', 7],
  ['Chicken 65', 'starters', 480, 'n', 3, 12, 'hot', 'plate', 'Crisp curry-leaf fried chicken, Chennai style.', 5],
  ['Onion pakoda', 'starters', 180, 'v', 1, 8, 'hot', 'plate', 'Onion fritters in a gram flour batter.', 4],
  ['Bhatmas sadeko', 'starters', 220, 'v', 2, 5, 'hot', 'plate', 'Roasted soybeans with onion, garlic, chilli and lemon.', 3],
  ['Pork sekuwa', 'starters', 520, 'n', 2, 18, 'tandoor', 'sekuwa', 'Charcoal-grilled pork with timur and garlic.', 5],
  ['Mutton seekh kebab', 'tandoor', 680, 'n', 2, 16, 'tandoor', 'sekuwa', 'Minced mutton with ginger and green chilli, grilled on skewers.', 4],
  ['Fish tikka', 'tandoor', 720, 'n', 2, 16, 'tandoor', 'sekuwa', 'Boneless fish in ajwain and mustard from the clay oven.', 3],
  ['Pork steam momo', 'momo', 300, 'n', 1, 12, 'momo', 'momo', 'Pork with spring onion and ginger, the way Boudha makes it.', 6, ['m-style', 'm-achar']],
  ['Sadeko momo, buff', 'momo', 340, 'n', 3, 14, 'momo', 'momo', 'Fried momo tossed with onion, tomato, timur and lemon.', 4],
  ['Dal bhat tarkari', 'thakali', 420, 'v', 1, 15, 'hot', 'thali', 'Rice, lentil soup, seasonal vegetable curry and achar. Refills on rice and dal.', 6],
  ['Khasi ko masu bhat', 'thakali', 890, 'n', 2, 20, 'hot', 'thali', 'Bone-in goat curry, home style, with rice and achar.', 5],
  ['Kachila', 'newari', 420, 'n', 3, 8, 'hot', 'sekuwa', 'Raw spiced buffalo mince with mustard oil and timur.', 2],
  ['Gundruk ko jhol', 'soups', 180, 'v', 1, 8, 'hot', 'thukpa', 'Fermented greens soup with soybean and tomato.', 3],
  ['Tomato shorba', 'soups', 220, 'v', 1, 8, 'hot', 'thukpa', 'Spiced tomato soup with cumin and coriander.', 2],
  ['Veg fried rice', 'noodles', 240, 'v', 1, 10, 'hot', 'plate', 'Jeera rice wok-tossed with vegetables and spring onion.', 4],
  ['Jeera rice', 'noodles', 220, 'v', 0, 8, 'hot', 'plate', 'Basmati tempered with cumin and ghee.', 6],
  ['Cheese naan', 'breads', 220, 'v', 0, 7, 'tandoor', 'sel', 'Naan stuffed with melted cheese.', 4],
  ['Aloo paratha', 'breads', 180, 'v', 1, 8, 'tandoor', 'sel', 'Whole wheat bread stuffed with spiced potato, with curd.', 4],
  ['Sikarni', 'desserts', 220, 'v', 0, 2, 'cold', 'lassi', 'Hung curd with saffron, cardamom and pistachio.', 2],
  ['Gajar halwa', 'desserts', 240, 'v', 0, 3, 'cold', 'plate', 'Slow-cooked carrot with milk, ghee and nuts.', 3],
  ['Kulfi', 'desserts', 200, 'v', 0, 2, 'cold', 'lassi', 'Frozen reduced milk with pistachio.', 4],
  ['Jeri with haluwa', 'desserts', 180, 'v', 0, 4, 'cold', 'plate', 'Hot jalebi with semolina haluwa.', 3],
  ['Rose falooda', 'desserts', 320, 'v', 0, 4, 'cold', 'lassi', 'Rose milk with vermicelli, basil seeds and ice cream.', 3],
  ['Hot lemon honey ginger', 'drinks', 160, 'v', 0, 3, 'bar', 'chiya', 'Fresh lemon, ginger and honey in hot water.', 6],
  ['Lemon tea', 'drinks', 70, 'v', 0, 3, 'bar', 'chiya', 'Black tea with lemon.', 4],
  ['Mango shake', 'drinks', 260, 'v', 0, 4, 'bar', 'lassi', 'Mango blended with cold milk.', 4],
  ['Mint lemonade', 'drinks', 220, 'v', 0, 3, 'bar', 'lassi', 'Lemon, fresh mint and soda over ice.', 5],
  ['Filter coffee', 'drinks', 180, 'v', 0, 4, 'bar', 'chiya', 'South Indian coffee with frothed milk.', 3],
  ['Chhyang', 'bar', 300, 'v', 0, 2, 'bar', 'lassi', 'Milky Himalayan rice beer.', 2],
  ['Old Durbar whisky, 30 ml', 'bar', 280, 'v', 0, 1, 'bar', 'lassi', 'Nepali blended whisky.', 3],
  ['Masala lemonade', 'drinks', 160, 'v', 0, 3, 'bar', 'lassi', 'Lemon, black salt and roasted cumin with soda.', 3],
]

const CATS: [string, string][] = [
  ['starters', 'Starters & sadeko'],
  ['momo', 'Momo'],
  ['soups', 'Thukpa & soups'],
  ['newari', 'Newari'],
  ['thakali', 'Thakali & dal bhat'],
  ['indian', 'Indian mains'],
  ['tandoor', 'Tandoor'],
  ['breads', 'Breads'],
  ['noodles', 'Noodles & rice'],
  ['desserts', 'Desserts'],
  ['drinks', 'Tea & drinks'],
  ['bar', 'Bar'],
]

const tints = ['butter', 'rose', 'sky', 'mint', 'lilac'] as const

const ALLERGY_RULES: [Allergen, RegExp][] = [
  ['peanuts', /peanut|wai wai/i],
  ['tree_nuts', /butter chicken|paneer butter|kheer|rasmalai|biryani|malai kofta|kulfi|sikarni|halwa|falooda/i],
  ['dairy', /paneer|lassi|butter|makhani|naan|kheer|rasmalai|jamun|dhau|coffee|chiya|mushroom soup|veg steam|kofta|kulfi|sikarni|halwa|falooda|shake|pav bhaji|paratha/i],
  ['gluten', /momo|thukpa|thenthuk|chowmein|naan|roti|paratha|wai wai|chilli|beer|samay|samosa|puri|bhature|pav|falooda|jeri/i],
  ['egg', /egg|chatamari|fried rice|samay/i],
  ['soy', /chowmein|chilli|fried rice|c momo|bhatmas|gundruk/i],
  ['sesame', /jhol|sadeko|yomari|samay|sel roti/i],
]
const SAVOURY = ['momo', 'thakali', 'newari', 'soups', 'noodles', 'starters', 'indian', 'tandoor']
function containsFor(name: string, cat: string, desc: string) {
  const out: string[] = []
  if ((SAVOURY.includes(cat) && name !== 'Yomari') || /garlic/i.test(name)) out.push('onion', 'garlic')
  if (/mushroom/i.test(name)) out.push('mushroom')
  if (/coriander/i.test(desc) || /biryani|paneer momo|garlic naan/i.test(name)) out.push('coriander')
  if (/paneer/i.test(name)) out.push('paneer')
  if (/cream|creamy/i.test(desc)) out.push('cream')
  return out
}

const FIRST = ['Aarati', 'Bibek', 'Sanjana', 'Rohan', 'Priya', 'Kiran', 'Nabin', 'Sita', 'Anish', 'Pooja', 'Rahul', 'Ishita', 'Suman', 'Dawa', 'Laxmi', 'Manish', 'Aakriti', 'Neha', 'Arjun', 'Riya', 'Tenzin', 'Sabina', 'Vikram', 'Elina', 'Ujjwal', 'Sneha', 'Bishal', 'Kabita', 'Aditya', 'Pemba']
const LAST = ['Shrestha', 'Maharjan', 'Gurung', 'Sharma', 'Iyer', 'Thapa', 'Rai', 'Adhikari', 'KC', 'Joshi', 'Verma', 'Mehta', 'Lama', 'Sherpa', 'Bhandari', 'Khadka', 'Pandey', 'Singh', 'Bista', 'Karki', 'Norbu', 'Magar', 'Rao', 'Tuladhar', 'Shakya', 'Basnet', 'Poudel', 'Tamang', 'Kapoor', 'Sherpa']

export function seed(): State {
  const rand = rng(240000)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]
  const between = (a: number, b: number) => a + rand() * (b - a)
  const int = (a: number, b: number) => Math.floor(between(a, b + 1))
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const iso = (d: Date | number) => new Date(d).toISOString()
  const ago = (min: number) => iso(now.getTime() - min * 60_000)
  const daysAgo = (d: number, hour = 12, min = 0) => new Date(today.getTime() - d * DAY + hour * 3_600_000 + min * 60_000)

  const people: Person[] = [
    { id: 'p-rama', name: 'Rama', email: 'rama.240000@gmail.com', roles: ['master_admin'], status: 'active', invitedAt: iso(daysAgo(180)), lastActive: ago(3) },
    { id: 'p-sujan', name: 'Sujan Shrestha', email: 'hire.ramaa+admin@gmail.com', roles: ['admin'], status: 'active', invitedAt: iso(daysAgo(170)), lastActive: ago(1) },
    { id: 'p-mina', name: 'Mina Lama', email: 'hire.ramaa+manager@gmail.com', roles: ['admin', 'kitchen_admin'], status: 'active', invitedAt: iso(daysAgo(120)), lastActive: ago(60 * 20) },
    { id: 'p-bikash', name: 'Bikash Gurung', email: 'hire.ramaa+kitchen@gmail.com', roles: ['kitchen_admin'], status: 'active', invitedAt: iso(daysAgo(168)), lastActive: ago(5) },
    { id: 'p-hari', name: 'Hari Thapa', email: 'hire.ramaa+tandoor@gmail.com', roles: ['kitchen_admin'], status: 'active', invitedAt: iso(daysAgo(150)), lastActive: ago(8) },
    { id: 'p-anjali', name: 'Anjali Tamang', email: 'hire.ramaa+waiter@gmail.com', roles: ['waiter'], status: 'active', invitedAt: iso(daysAgo(160)), lastActive: ago(2) },
    { id: 'p-prakash', name: 'Prakash Rai', email: 'hire.ramaa+waiter2@gmail.com', roles: ['waiter'], status: 'active', invitedAt: iso(daysAgo(90)), lastActive: ago(4) },
    { id: 'p-sunita', name: 'Sunita Magar', email: 'hire.ramaa+waiter3@gmail.com', roles: ['waiter'], status: 'active', invitedAt: iso(daysAgo(40)), lastActive: ago(12) },
    { id: 'p-nisha', name: 'Nisha Thapa', email: 'hire.ramaa+nisha@gmail.com', roles: ['admin'], status: 'invited', invitedAt: iso(daysAgo(2)) },
    { id: 'p-dipak', name: 'Dipak Karki', email: 'hire.ramaa+dipak@gmail.com', roles: ['waiter'], status: 'revoked', invitedAt: iso(daysAgo(200)), lastActive: iso(daysAgo(35)) },
  ]

  const stations: Station[] = [
    { id: 'momo', name: 'Momo station', warnMin: 10, lateMin: 18 },
    { id: 'hot', name: 'Hot line', warnMin: 12, lateMin: 20 },
    { id: 'tandoor', name: 'Tandoor', warnMin: 14, lateMin: 22 },
    { id: 'cold', name: 'Cold & desserts', warnMin: 5, lateMin: 10 },
    { id: 'bar', name: 'Bar & tea', warnMin: 5, lateMin: 10 },
  ]

  const categories: Category[] = CATS.map(([id, name], i) => ({ id, name, order: i }))

  const modGroups: ModGroup[] = [
    { id: 'm-style', name: 'Momo style', min: 1, max: 1, options: [{ id: 'o1', name: 'Steamed', price: 0 }, { id: 'o2', name: 'Fried', price: r(40) }, { id: 'o3', name: 'Kothey', price: r(40) }, { id: 'o4', name: 'Jhol', price: r(60) }] },
    { id: 'm-achar', name: 'Extra achar', min: 0, max: 2, options: [{ id: 'o5', name: 'Timur tomato achar', price: r(30) }, { id: 'o6', name: 'Sesame achar', price: r(30) }] },
    { id: 'c-spice', name: 'Heat', min: 1, max: 1, options: [{ id: 'o7', name: 'Mild', price: 0 }, { id: 'o8', name: 'Medium', price: 0 }, { id: 'o9', name: 'Nepali hot', price: 0 }] },
    { id: 'c-extra', name: 'Add to any curry', min: 0, max: 3, options: [{ id: 'o10', name: 'Extra paneer', price: r(120) }, { id: 'o11', name: 'Butter on top', price: r(40) }, { id: 'o12', name: 'Steamed rice', price: r(120) }] },
  ]

  const menu: MenuItem[] = ITEMS.map((s, i) => {
    const [name, cat, price, diet, spice, prep, station, art, desc, weight, mods] = s
    const costPct = cat === 'bar' ? 0.42 : cat === 'drinks' ? 0.22 : 0.3 + rand() * 0.08
    return {
      id: `i${i + 1}`,
      name,
      categoryId: cat,
      price: r(price),
      cost: Math.round(r(price) * costPct),
      diet: diet === 'v' ? 'veg' : 'nonveg',
      spice,
      prepMin: prep,
      stationId: station,
      available: !['Yomari', 'Rasmalai'].includes(name),
      description: desc,
      modGroupIds: mods ?? (cat === 'indian' ? ['c-extra'] : []),
      art,
      tint: tints[i % tints.length],
      popular: weight >= 9,
      allergens: ALLERGY_RULES.filter(([, re]) => re.test(name)).map(([a]) => a),
      contains: containsFor(name, cat, desc),
      memberOnly: name === 'Chatamari, chicken' || undefined,
    }
  })
  const weights = ITEMS.map((s) => s[9])

  const areas = [
    { id: 'a-main', name: 'Main hall' },
    { id: 'a-roof', name: 'Rooftop' },
    { id: 'a-garden', name: 'Garden' },
  ]
  const LAYOUT: [string, string, number, DiningTable['shape'], number, number, number?][] = [
    ['t-1', 'a-main', 2, 'round', 240, 168],
    ['t-2', 'a-main', 4, 'square', 384, 168],
    ['t-3', 'a-main', 5, 'square', 648, 168],
    ['t-4', 'a-main', 2, 'round', 792, 168],
    ['t-5', 'a-main', 6, 'long', 240, 336],
    ['t-6', 'a-main', 4, 'square', 240, 504],
    ['t-7', 'a-main', 3, 'round', 408, 504],
    ['t-8', 'a-main', 8, 'long', 648, 336],
    ['t-r1', 'a-roof', 4, 'round', 264, 192],
    ['t-r2', 'a-roof', 4, 'round', 456, 192],
    ['t-r3', 'a-roof', 2, 'round', 648, 192],
    ['t-r4', 'a-roof', 6, 'long', 360, 456],
    ['t-r5', 'a-roof', 5, 'round', 600, 456],
    ['t-r6', 'a-roof', 2, 'round', 768, 456],
    ['t-g1', 'a-garden', 4, 'square', 240, 192],
    ['t-g2', 'a-garden', 6, 'long', 528, 192],
    ['t-g3', 'a-garden', 4, 'square', 240, 456],
    ['t-g4', 'a-garden', 3, 'round', 528, 456],
  ]
  const tables: DiningTable[] = LAYOUT.map(([id, areaId, seats, shape, x, y, rot]) => ({ id, label: id.slice(2).toUpperCase(), areaId, seats, shape, x, y, rot, state: 'free' as const }))

  const settings: State['settings'] = {
    restaurant: 'Puzzles',
    outlet: 'Jhamsikhel',
    address: 'Jhamsikhel Road, Lalitpur 44600, Nepal',
    phone: '+977 1-5520 240',
    email: 'hello@puzzles.com.np',
    currency: 'NPR',
    timezone: 'Asia/Kathmandu',
    serviceChargeBps: 1000,
    taxBps: 0,
    roundTo: 100,
    discountLimitBps: 1000,
    codeLength: 4,
    attemptLimit: 5,
    opensAt: '10:00',
    closesAt: '22:30',
    lowRatingThreshold: 3,
    payableReminderDays: 3,
    pointsPer100: 1,
    accent: '',
    orderAheadCap: r(3000),
  }

  const history: DaySummary[] = []
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  for (let d = 90; d >= 1; d--) {
    const date = daysAgo(d, 0)
    const dow = date.getDay()
    const dayFactor = (dow === 6 ? 1.38 : dow === 5 ? 1.25 : dow === 0 ? 1.05 : 0.92) * (1 + (90 - d) * 0.0018) * between(0.88, 1.12)
    const items: Record<string, number> = {}
    let sales = 0
    menu.forEach((m, i) => {
      const q = Math.max(0, Math.round((weights[i] / totalWeight) * 330 * dayFactor * between(0.6, 1.4)))
      if (q) {
        items[m.id] = q
        sales += q * m.price
      }
    })
    sales = Math.round(sales * 1.1)
    const bills = Math.round(sales / r(between(1650, 2050)))
    const covers = Math.round(bills * between(2.3, 2.9))
    const cash = Math.round(sales * between(0.26, 0.34))
    const card = Math.round(sales * between(0.15, 0.21))
    const credit = Math.round(sales * between(0.03, 0.07))
    const qr = sales - cash - card - credit
    const dine = Math.round(sales * between(0.68, 0.76))
    const take = Math.round(sales * between(0.11, 0.16))
    const counter = Math.round(sales * between(0.05, 0.09))
    const prof = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2.5, 4, 8, 9.5, 6, 3.5, 3, 4, 6.5, 9.5, 10.5, 8, 4.5, 0].map((v, h) => (v ? v * (dow === 6 || dow === 5 ? (h >= 18 ? 1.35 : 1.05) : dow === 0 ? (h < 16 ? 1.25 : 0.9) : 1) * between(0.8, 1.2) : 0))
    const profTotal = prof.reduce((a, b) => a + b, 0)
    const hours = prof.map((v) => Math.round((sales * v) / profTotal))
    history.push({ date: dayKey(date), sales, bills, covers, discounts: Math.round(sales * between(0.01, 0.03)), voids: int(0, 4), byMethod: { cash, card, qr, credit }, byChannel: { dine_in: dine, takeaway: take, counter, phone: sales - dine - take - counter }, items, hours })
  }

  const staffNames = ['Sujan', 'Rama', 'Mina']
  const cfg = { serviceChargeBps: settings.serviceChargeBps, taxBps: 0, taxOnServiceCharge: false, roundTo: settings.roundTo }
  const weightedPick = () => {
    let x = rand() * totalWeight
    for (let i = 0; i < menu.length; i++) {
      x -= weights[i]
      if (x <= 0) return menu[i]
    }
    return menu[0]
  }
  const device = () => `••${int(10, 99)}`
  const makeLines = (n: number, at: string, state: Line['state'], guestShare = 0.6): Line[] => {
    const out: Line[] = []
    for (let i = 0; i < n; i++) {
      const m = weightedPick()
      const existing = out.find((l) => l.itemId === m.id)
      if (existing) {
        existing.qty++
        continue
      }
      out.push({ id: newId(), itemId: m.id, name: m.name, qty: rand() < 0.25 ? 2 : 1, price: m.price, state, origin: rand() < guestShare ? { kind: 'guest', device: device() } : { kind: 'staff', name: pick(staffNames) }, at })
    }
    return out
  }

  let orderNo = 1180
  let billNo = 4821
  const tabs: Tab[] = []
  const guestsList: Guest[] = []
  const shiftStartMin = 9 * 60
  const paidCount = 38
  for (let i = 0; i < paidCount; i++) {
    const openedMin = shiftStartMin - Math.round((i / paidCount) * (shiftStartMin - 75)) - int(0, 8)
    const openedAt = ago(openedMin)
    const closedAt = ago(Math.max(openedMin - int(35, 80), 20))
    const channel: Channel = rand() < 0.72 ? 'dine_in' : pick(['takeaway', 'counter', 'phone'] as const)
    const table = channel === 'dine_in' ? pick(tables) : undefined
    const lines = makeLines(int(2, 7), openedAt, 'served', channel === 'dine_in' ? 0.65 : 0)
    const discount = rand() < 0.12 ? { kind: 'percent' as const, bps: pick([500, 1000]), reason: pick(['Regular guest', 'Staff meal', 'Birthday']), by: pick(staffNames) } : undefined
    const totals = computeBill(lines.map((l) => ({ unitPrice: l.price, qty: l.qty })), { ...cfg, serviceChargeBps: channel === 'dine_in' ? cfg.serviceChargeBps : 0 }, discount)
    const method: PayMethod = rand() < 0.3 ? 'cash' : rand() < 0.55 ? 'qr' : rand() < 0.85 ? 'card' : 'qr'
    const split = rand() < 0.1
    const payments = split
      ? [
          { id: newId(), method: 'cash' as const, amount: Math.round(totals.total / 2 / 100) * 100, at: closedAt, by: pick(staffNames) },
          { id: newId(), method: 'qr' as const, amount: totals.total - Math.round(totals.total / 2 / 100) * 100, at: closedAt, by: pick(staffNames), ref: `FP${int(100000, 999999)}` },
        ]
      : [{ id: newId(), method, amount: totals.total, at: closedAt, by: pick(staffNames), ref: method === 'qr' ? `FP${int(100000, 999999)}` : method === 'card' ? `•• ${int(1000, 9999)}` : undefined }]
    tabs.push({
      id: newId(),
      no: orderNo++,
      billNo: billNo++,
      kind: 'bill',
      channel,
      tableId: table?.id,
      tableLabel: table?.label,
      guests: channel === 'dine_in' ? int(1, 5) : 1,
      name: channel === 'dine_in' ? undefined : `${pick(FIRST)} ${pick(LAST)}`,
      openedAt,
      closedAt,
      lines,
      discount,
      payments,
      status: 'paid',
      createdBy: pick(staffNames),
    })
  }

  const live: [string, DiningTable['state'], number, number, Line['state'][]][] = [
    ['t-2', 'seated', 2, 6, []],
    ['t-3', 'ordered', 4, 24, ['preparing', 'preparing', 'sent', 'served']],
    ['t-5', 'served', 5, 52, ['served', 'served', 'served', 'served', 'preparing']],
    ['t-7', 'bill_requested', 3, 78, ['served', 'served', 'served', 'served']],
    ['t-r1', 'ordered', 4, 18, ['sent', 'sent', 'preparing']],
    ['t-r3', 'served', 6, 64, ['served', 'served', 'served', 'served', 'served']],
    ['t-g2', 'ordered', 5, 31, ['ready', 'ready', 'preparing', 'held', 'held']],
    ['t-g4', 'seated', 3, 3, []],
    ['t-4', 'served', 2, 40, ['served', 'served', 'served']],
  ]
  const servers = ['Anjali', 'Prakash', 'Sunita']
  for (const [tid, state, guests, mins, states] of live) {
    const t = tables.find((x) => x.id === tid)!
    const openedAt = ago(mins)
    const lines: Line[] = []
    states.forEach((st, i) => {
      const m = weightedPick()
      lines.push({ id: newId(), itemId: m.id, name: m.name, qty: rand() < 0.3 ? 2 : 1, price: m.price, state: st, course: st === 'held' ? 2 : 1, origin: rand() < 0.7 ? { kind: 'guest', device: device() } : { kind: 'staff', name: pick(staffNames) }, at: ago(Math.max(mins - 4 - i, 1)) })
    })
    const tab: Tab = { id: newId(), no: orderNo++, kind: 'bill', channel: 'dine_in', tableId: t.id, tableLabel: t.label, guests, openedAt, lines, payments: [], status: state === 'bill_requested' ? 'requested' : 'open', createdBy: pick(servers) }
    tabs.push(tab)
    Object.assign(t, { state, guests, seatedAt: openedAt, tabId: tab.id, code: String(int(1000, 9999)).slice(0, settings.codeLength), server: pick(servers) })
  }
  tables.find((t) => t.id === 't-3')!.request = { kind: 'water', at: ago(2) }
  tables.find((t) => t.id === 't-7')!.request = { kind: 'bill', at: ago(4) }
  tables.find((t) => t.id === 't-g2')!.request = { kind: 'waiter', at: ago(1) }
  Object.assign(tables.find((t) => t.id === 't-6')!, { state: 'cleaning', seatedAt: ago(6) })
  Object.assign(tables.find((t) => t.id === 't-8')!, { state: 'reserved', reservedFor: 'Shrestha party · 19:30' })
  Object.assign(tables.find((t) => t.id === 't-r5')!, { state: 'reserved', reservedFor: 'Priya Iyer · 20:00' })

  tabs.push({ id: newId(), no: orderNo++, kind: 'bill', channel: 'takeaway', guests: 1, name: 'Kiran Thapa', openedAt: ago(14), lines: makeLines(3, ago(14), 'preparing', 0), payments: [], status: 'open', createdBy: 'Sujan' })
  tabs.push({ id: newId(), no: orderNo++, kind: 'bill', channel: 'phone', guests: 1, name: 'Bluebird Travels', openedAt: ago(9), lines: makeLines(5, ago(9), 'sent', 0), payments: [], status: 'open', createdBy: 'Sujan' })
  tabs.push({ id: newId(), no: orderNo++, kind: 'bill', channel: 'counter', guests: 1, name: 'Walk-in', openedAt: ago(5), lines: makeLines(2, ago(5), 'ready', 0), payments: [], status: 'open', createdBy: 'Sujan' })

  const r3 = tabs.find((t) => t.tableId === 't-r3')!
  const t5 = tabs.find((t) => t.tableId === 't-5')!
  const sekuwa = menu.find((m) => m.name === 'Chicken sekuwa')!
  t5.lines.push({ id: newId(), itemId: sekuwa.id, name: sekuwa.name, qty: 1, price: sekuwa.price, state: 'preparing', course: 1, origin: { kind: 'guest', device: '••41' }, at: ago(22) })
  const voidLine = t5.lines[t5.lines.length - 1]
  const yesterdayBill = 4780
  const approvals: Approval[] = [
    { id: newId(), kind: 'discount', at: ago(6), by: 'Sujan Shrestha', title: `20% off Table R3`, detail: `Party of 6, regulars from Himal Tech. Limit for admins is 10%.`, reason: 'Regular guests, slow service on mains', amount: 0, status: 'pending', tabId: r3.id, bps: 2000 },
    { id: newId(), kind: 'void', at: ago(3), by: 'Sujan Shrestha', title: `Void 1 × Chicken sekuwa, Table 5`, detail: 'Cooking started 6 minutes ago on Tandoor.', reason: 'Guest changed their mind', amount: sekuwa.price, status: 'pending', tabId: t5.id, lineId: voidLine.id },
    { id: newId(), kind: 'refund', at: ago(95), by: 'Mina Lama', title: `Refund रू 650 on bill #${yesterdayBill}`, detail: 'Butter chicken sent back as too salty. Bill paid by QR yesterday.', reason: 'Dish quality', amount: r(650), status: 'pending' },
    { id: newId(), kind: 'discount', at: iso(daysAgo(1, 20, 10)), by: 'Sujan Shrestha', title: '15% off Table 4', detail: 'Birthday party of 4.', reason: 'Birthday', amount: 0, status: 'approved', decidedBy: 'Rama', decidedAt: iso(daysAgo(1, 20, 14)), bps: 1500 },
    { id: newId(), kind: 'void', at: iso(daysAgo(2, 13, 40)), by: 'Mina Lama', title: 'Void 2 × Buff choila, Table G1', detail: 'Cooked and served.', reason: 'Wrong order entered', amount: r(760), status: 'rejected', decidedBy: 'Rama', decidedAt: iso(daysAgo(2, 13, 52)) },
  ]

  const firstOpen = Math.max(...tabs.map((t) => (now.getTime() - new Date(t.openedAt).getTime()) / 60_000))
  const shifts: Shift[] = [{ id: newId(), openedAt: ago(firstOpen + 20), openedBy: 'Sujan Shrestha', float: r(5000) }]
  for (let d = 1; d <= 14; d++) {
    const h = history[history.length - d]
    const expected = r(5000) + h.byMethod.cash
    const diff = pick([0, 0, 0, -r(120), r(50), -r(500), 0, r(20), -r(10)])
    shifts.push({ id: newId(), openedAt: iso(daysAgo(d, 9, 40)), openedBy: pick(['Sujan Shrestha', 'Mina Lama']), float: r(5000), closedAt: iso(daysAgo(d, 22, 50)), closedBy: pick(['Sujan Shrestha', 'Mina Lama', 'Rama']), expected, counted: expected + diff, note: diff < -r(100) ? 'Short. Change given twice on a 1,000 note, checked CCTV.' : undefined })
  }

  const clearances: Clearance[] = []
  for (let d = 1; d <= 12; d++) {
    const h = history[history.length - d]
    const date = h.date
    const flagged = d === 6
    const pending = d === 1
    clearances.push({
      date,
      closed: !pending,
      closedBy: pending ? undefined : pick(['Sujan Shrestha', 'Mina Lama']),
      closedAt: pending ? undefined : iso(daysAgo(d - 1, 10, 15)),
      lines: [
        { method: 'cash', recorded: h.byMethod.cash, actual: pending ? undefined : h.byMethod.cash - (d === 3 ? r(500) : 0), status: pending ? 'pending' : d === 3 ? 'flagged' : 'cleared', note: d === 3 ? 'Short 500, matched the shift close note.' : undefined },
        { method: 'card', recorded: h.byMethod.card, actual: pending ? undefined : h.byMethod.card - (flagged ? r(1250) : 0), status: pending ? 'pending' : flagged ? 'flagged' : 'cleared', note: flagged ? 'Bank settlement short 1,250. Raised with the card acquirer.' : undefined },
        { method: 'qr', recorded: h.byMethod.qr, actual: pending ? undefined : h.byMethod.qr, status: pending ? 'pending' : 'cleared' },
      ],
      deposits: pending || d % 2 === 0 ? [] : [{ id: newId(), amount: Math.floor(h.byMethod.cash / r(1000)) * r(1000), bank: 'Nabil Bank, Jhamsikhel', ref: `DEP-${int(10000, 99999)}`, at: iso(daysAgo(d - 1, 11)), by: 'Sujan Shrestha' }],
    })
  }

  const suppliers: Supplier[] = [
    { id: 's-meat', name: 'Himalayan Meat Suppliers', contact: 'Ram Bahadur KC', phone: '+977 980-1234567', email: 'orders@himalayanmeat.example', termsDays: 15, supplies: 'Chicken, buff, mutton' },
    { id: 's-veg', name: 'Kalimati Fresh Veg', contact: 'Gita Maharjan', phone: '+977 984-1122334', email: 'gita@kalimatifresh.example', termsDays: 7, supplies: 'Vegetables, herbs, fruit' },
    { id: 's-dairy', name: 'Everest Dairy Co.', contact: 'Sushil Pradhan', phone: '+977 985-5566778', email: 'sales@everestdairy.example', termsDays: 15, supplies: 'Milk, paneer, curd, butter, cream' },
    { id: 's-grain', name: 'Sagarmatha Grains & Oil', contact: 'Deepak Agrawal', phone: '+977 980-9988776', email: 'deepak@sagarmathagrains.example', termsDays: 30, supplies: 'Rice, flour, lentils, oil, spices' },
    { id: 's-bev', name: 'Valley Beverages Pvt. Ltd.', contact: 'Anup Shah', phone: '+977 981-4455667', email: 'anup@valleybev.example', termsDays: 30, supplies: 'Beer, spirits, soft drinks, water' },
    { id: 's-gas', name: 'Himal Gas Traders', contact: 'Bimal Thapa', phone: '+977 982-3344556', email: 'himalgas@example.com', termsDays: 7, supplies: 'LPG cylinders' },
    { id: 's-pack', name: 'Kathmandu Packaging House', contact: 'Sarita Joshi', phone: '+977 986-7788990', email: 'sarita@ktmpack.example', termsDays: 30, supplies: 'Takeaway boxes, napkins, bags' },
  ]

  const S = (name: string, unit: string, group: string, onHand: number, min: number, par: number, cost: number, supplierId: string): StockItem => ({ id: newId(), name, unit, group, onHand, min, par, cost: r(cost), supplierId, countedAt: iso(daysAgo(int(1, 6), 22)) })
  const stock: StockItem[] = [
    S('Chicken, boneless', 'kg', 'Meat', 14.5, 10, 30, 560, 's-meat'),
    S('Chicken, on the bone', 'kg', 'Meat', 6, 8, 20, 420, 's-meat'),
    S('Buff mince', 'kg', 'Meat', 9, 8, 25, 520, 's-meat'),
    S('Buff, dried (sukuti)', 'kg', 'Meat', 2.2, 2, 6, 1800, 's-meat'),
    S('Mutton', 'kg', 'Meat', 3.5, 5, 12, 1250, 's-meat'),
    S('Paneer', 'kg', 'Dairy', 4, 4, 10, 780, 's-dairy'),
    S('Milk', 'L', 'Dairy', 22, 15, 40, 110, 's-dairy'),
    S('Curd (dahi)', 'kg', 'Dairy', 6, 5, 15, 180, 's-dairy'),
    S('Butter', 'kg', 'Dairy', 1.5, 3, 8, 1100, 's-dairy'),
    S('Fresh cream', 'L', 'Dairy', 2, 2, 6, 520, 's-dairy'),
    S('Juju dhau, clay pots', 'pcs', 'Dairy', 8, 10, 30, 110, 's-dairy'),
    S('Maida flour', 'kg', 'Dry goods', 42, 25, 100, 78, 's-grain'),
    S('Atta flour', 'kg', 'Dry goods', 18, 15, 50, 72, 's-grain'),
    S('Basmati rice', 'kg', 'Dry goods', 28, 20, 75, 210, 's-grain'),
    S('Jeera masino rice', 'kg', 'Dry goods', 55, 25, 100, 120, 's-grain'),
    S('Black lentils (maas)', 'kg', 'Dry goods', 7, 5, 20, 210, 's-grain'),
    S('Chickpeas', 'kg', 'Dry goods', 9, 5, 15, 160, 's-grain'),
    S('Beaten rice (chiura)', 'kg', 'Dry goods', 3, 4, 12, 140, 's-grain'),
    S('Sunflower oil, 15 L tin', 'tin', 'Dry goods', 3, 2, 6, 3400, 's-grain'),
    S('Mustard oil', 'L', 'Dry goods', 6, 4, 12, 330, 's-grain'),
    S('Ghee', 'kg', 'Dry goods', 2, 2, 6, 1350, 's-grain'),
    S('Timur (Sichuan pepper)', 'g', 'Spices', 400, 250, 1000, 3, 's-grain'),
    S('Garam masala', 'g', 'Spices', 600, 500, 2000, 1.4, 's-grain'),
    S('Ilam tea leaves', 'kg', 'Spices', 1.2, 1, 4, 950, 's-grain'),
    S('Sugar', 'kg', 'Dry goods', 14, 10, 30, 110, 's-grain'),
    S('Onions', 'kg', 'Produce', 18, 15, 50, 85, 's-veg'),
    S('Tomatoes', 'kg', 'Produce', 9, 10, 30, 70, 's-veg'),
    S('Potatoes', 'kg', 'Produce', 26, 15, 50, 60, 's-veg'),
    S('Cabbage', 'kg', 'Produce', 7, 8, 20, 45, 's-veg'),
    S('Ginger', 'kg', 'Produce', 2.5, 2, 6, 220, 's-veg'),
    S('Garlic', 'kg', 'Produce', 3, 2, 6, 260, 's-veg'),
    S('Green chilli', 'kg', 'Produce', 1.2, 1, 3, 180, 's-veg'),
    S('Coriander', 'bunch', 'Produce', 6, 10, 25, 20, 's-veg'),
    S('Gundruk', 'kg', 'Produce', 1.8, 1, 4, 600, 's-veg'),
    S('Eggs', 'tray', 'Produce', 4, 3, 10, 390, 's-veg'),
    S('Gorkha beer, 650 ml', 'bottle', 'Bar', 34, 24, 96, 365, 's-bev'),
    S('Everest beer, 650 ml', 'bottle', 'Bar', 15, 24, 72, 395, 's-bev'),
    S('Khukri rum, 750 ml', 'bottle', 'Bar', 4, 3, 10, 1650, 's-bev'),
    S('Coke, 330 ml', 'can', 'Bar', 46, 24, 96, 62, 's-bev'),
    S('Mineral water, 1 L', 'bottle', 'Bar', 30, 36, 120, 20, 's-bev'),
    S('Millet for tongba', 'kg', 'Bar', 5, 3, 10, 260, 's-bev'),
    S('LPG cylinder, 14.2 kg', 'cylinder', 'Utilities', 3, 4, 8, 1910, 's-gas'),
    S('Takeaway boxes, 750 ml', 'pcs', 'Packaging', 140, 100, 500, 14, 's-pack'),
    S('Paper napkins', 'pack', 'Packaging', 12, 10, 40, 85, 's-pack'),
    S('Paper bags, large', 'pcs', 'Packaging', 60, 50, 200, 9, 's-pack'),
  ]
  const sid = (name: string) => stock.find((s) => s.name === name)!.id

  const pos: PurchaseOrder[] = [
    { id: newId(), no: 312, supplierId: 's-meat', status: 'sent', createdAt: iso(daysAgo(0, 8, 10)), sentAt: iso(daysAgo(0, 8, 12)), expectedAt: iso(daysAgo(-1, 9)), lines: [{ stockId: sid('Chicken, on the bone'), qty: 15, received: 0, cost: r(420) }, { stockId: sid('Mutton'), qty: 8, received: 0, cost: r(1250) }, { stockId: sid('Buff mince'), qty: 15, received: 0, cost: r(520) }] },
    { id: newId(), no: 311, supplierId: 's-dairy', status: 'partly_received', createdAt: iso(daysAgo(1, 9)), sentAt: iso(daysAgo(1, 9, 5)), expectedAt: iso(daysAgo(0, 9)), lines: [{ stockId: sid('Butter'), qty: 6, received: 0, cost: r(1100) }, { stockId: sid('Paneer'), qty: 6, received: 6, cost: r(780) }, { stockId: sid('Juju dhau, clay pots'), qty: 24, received: 12, cost: r(110) }] },
    { id: newId(), no: 310, supplierId: 's-veg', status: 'draft', createdAt: iso(daysAgo(0, 10)), expectedAt: iso(daysAgo(-1, 7)), lines: [{ stockId: sid('Tomatoes'), qty: 20, received: 0, cost: r(70) }, { stockId: sid('Cabbage'), qty: 12, received: 0, cost: r(45) }, { stockId: sid('Coriander'), qty: 20, received: 0, cost: r(20) }] },
    { id: newId(), no: 309, supplierId: 's-grain', status: 'received', createdAt: iso(daysAgo(4, 10)), sentAt: iso(daysAgo(4, 10, 3)), expectedAt: iso(daysAgo(3, 10)), lines: [{ stockId: sid('Maida flour'), qty: 50, received: 50, cost: r(78) }, { stockId: sid('Basmati rice'), qty: 50, received: 50, cost: r(210) }, { stockId: sid('Sunflower oil, 15 L tin'), qty: 4, received: 4, cost: r(3400) }] },
    { id: newId(), no: 308, supplierId: 's-bev', status: 'received', createdAt: iso(daysAgo(6, 11)), sentAt: iso(daysAgo(6, 11, 2)), expectedAt: iso(daysAgo(5, 11)), lines: [{ stockId: sid('Gorkha beer, 650 ml'), qty: 72, received: 72, cost: r(365) }, { stockId: sid('Coke, 330 ml'), qty: 48, received: 48, cost: r(62) }] },
    { id: newId(), no: 307, supplierId: 's-pack', status: 'cancelled', createdAt: iso(daysAgo(9, 15)), expectedAt: iso(daysAgo(7, 11)), lines: [{ stockId: sid('Paper bags, large'), qty: 200, received: 0, cost: r(9) }], note: 'Supplier out of stock, ordered from the market.' },
  ]

  const waste: Waste[] = [
    { id: newId(), stockId: sid('Tomatoes'), qty: 2, reason: 'Spoiled', at: iso(daysAgo(0, 9, 30)), by: 'Bikash Gurung' },
    { id: newId(), stockId: sid('Milk'), qty: 3, reason: 'Spoiled', at: iso(daysAgo(1, 21)), by: 'Bikash Gurung' },
    { id: newId(), stockId: sid('Chicken, boneless'), qty: 0.8, reason: 'Dropped', at: iso(daysAgo(2, 13)), by: 'Hari Thapa' },
    { id: newId(), stockId: sid('Coriander'), qty: 4, reason: 'Wilted', at: iso(daysAgo(3, 10)), by: 'Bikash Gurung' },
    { id: newId(), stockId: sid('Gorkha beer, 650 ml'), qty: 2, reason: 'Broken bottle', at: iso(daysAgo(4, 20)), by: 'Mina Lama' },
    { id: newId(), stockId: sid('Buff mince'), qty: 1.2, reason: 'Overproduction', at: iso(daysAgo(5, 22)), by: 'Bikash Gurung' },
    { id: newId(), stockId: sid('Curd (dahi)'), qty: 1, reason: 'Past date', at: iso(daysAgo(6, 9)), by: 'Hari Thapa' },
  ]

  const counts: StockCount[] = [
    { id: newId(), at: iso(daysAgo(1, 22, 30)), by: 'Mina Lama', lines: [{ stockId: sid('Chicken, boneless'), expected: 15.2, counted: 14.5 }, { stockId: sid('Paneer'), expected: 4, counted: 4 }, { stockId: sid('Gorkha beer, 650 ml'), expected: 36, counted: 34 }, { stockId: sid('Basmati rice'), expected: 28.5, counted: 28 }] },
    { id: newId(), at: iso(daysAgo(8, 22, 40)), by: 'Sujan Shrestha', lines: [{ stockId: sid('Mutton'), expected: 6, counted: 5.6 }, { stockId: sid('Khukri rum, 750 ml'), expected: 5, counted: 5 }] },
  ]

  const P = (vendor: string, category: PayableCategory, description: string, amount: number, issuedDaysAgo: number, dueInDays: number, paidPart: number, supplierId?: string): Payable => ({
    id: newId(),
    vendor,
    category,
    description,
    amount: r(amount),
    issuedAt: iso(daysAgo(issuedDaysAgo, 10)),
    dueAt: iso(daysAgo(-dueInDays, 17)),
    supplierId,
    payments: paidPart > 0 ? [{ id: newId(), amount: Math.round(r(amount) * paidPart), method: pick(['bank', 'bank', 'cash', 'qr'] as const), at: iso(daysAgo(Math.max(issuedDaysAgo - 2, 0), 14)), by: pick(['Rama', 'Sujan Shrestha']), ref: `TXN${int(100000, 999999)}` }] : [],
  })
  const payables: Payable[] = [
    P('Hari Prasad Maharjan', 'rent', 'Shop rent, Mangsir', 185000, 2, 5, 0),
    P('Hari Prasad Maharjan', 'rent', 'Shop rent, Kartik', 185000, 32, -25, 1),
    P('Nepal Electricity Authority', 'utilities', 'Electricity, meter 04-221-187', 31480, 6, 3, 0),
    P('KUKL Lalitpur', 'utilities', 'Water and sewage', 3250, 18, -4, 0),
    P('WorldLink Communications', 'utilities', 'Fibre internet, 300 Mbps', 2825, 10, -2, 1),
    P('Himal Gas Traders', 'supplier', 'LPG refill, 10 cylinders', 19100, 9, -2, 0.5, 's-gas'),
    P('Staff payroll', 'salaries', 'Salaries for 14 staff, Kartik', 435000, 33, -28, 1),
    P('Staff payroll', 'salaries', 'Salaries for 14 staff, Mangsir', 442000, 0, 26, 0),
    P('Himalayan Meat Suppliers', 'supplier', 'Bill HMS-2291, chicken and buff', 64800, 8, 7, 0, 's-meat'),
    P('Kalimati Fresh Veg', 'supplier', 'Bill KFV-0874, weekly produce', 21350, 9, -2, 0, 's-veg'),
    P('Everest Dairy Co.', 'supplier', 'Bill ED-5512, paneer and milk', 28400, 4, 11, 0, 's-dairy'),
    P('Valley Beverages Pvt. Ltd.', 'supplier', 'Bill VB-1190, beer and soft drinks', 52600, 6, 24, 0.4, 's-bev'),
    P('Sagarmatha Grains & Oil', 'supplier', 'Bill SGO-3307, rice, flour and oil', 38900, 4, 26, 1, 's-grain'),
    P('Clean Air Services', 'maintenance', 'Kitchen chimney and duct cleaning', 6500, 3, 4, 0),
    P('Pest Guard Nepal', 'maintenance', 'Monthly pest control', 4000, 12, -5, 1),
    P('Meta Ads', 'marketing', 'Instagram promotion, Momo Week', 8000, 15, -10, 1),
    P('Octate Studio', 'subscription', 'Restaurant platform, Growth plan', 5999, 1, 12, 0),
    P('Lalitpur Metro, Ward 3', 'other', 'Waste collection fee', 1500, 25, -6, 0),
    P('Card acquirer', 'other', 'Card terminal rental, Kartik', 1130, 5, 9, 0),
  ]

  const customers: CreditCustomer[] = [
    { id: 'c-himal', name: 'Himal Tech Pvt. Ltd.', contact: 'Rabin Shrestha', email: 'accounts@himaltech.example', phone: '+977 1-5536 110', limit: r(150000) },
    { id: 'c-blue', name: 'Bluebird Travels & Tours', contact: 'Asha Gurung', email: 'asha@bluebirdtravels.example', phone: '+977 980-7766554', limit: r(80000) },
    { id: 'c-joshi', name: 'Dr. Anil Joshi', contact: 'Anil Joshi', email: 'anil.joshi@example.com', phone: '+977 984-1239870', limit: r(25000) },
    { id: 'c-ward', name: 'Ward 3 Office, Lalitpur', contact: 'Section officer', email: 'ward3@example.gov.np', phone: '+977 1-5521 003', limit: r(60000) },
    { id: 'c-film', name: 'Kathmandu Film Society', contact: 'Prabin Tuladhar', email: 'events@ktmfilm.example', phone: '+977 981-2200334', limit: r(40000) },
  ]
  const R = (customerId: string, bill: number, amount: number, daysOld: number, collected: number): Receivable => ({ id: newId(), customerId, billNo: bill, amount: r(amount), issuedAt: iso(daysAgo(daysOld, 14)), dueAt: iso(daysAgo(daysOld - 30, 14)), collections: collected ? [{ id: newId(), amount: r(collected), method: 'bank', at: iso(daysAgo(Math.max(daysOld - 10, 0), 12)), by: 'Rama', ref: `TXN${int(100000, 999999)}` }] : [] })
  const receivables: Receivable[] = [
    R('c-himal', 4790, 18640, 4, 0),
    R('c-himal', 4702, 24300, 19, 0),
    R('c-himal', 4511, 31850, 47, 15000),
    R('c-blue', 4805, 9820, 2, 0),
    R('c-blue', 4433, 12600, 64, 0),
    R('c-joshi', 4761, 4380, 9, 0),
    R('c-ward', 4610, 22500, 33, 0),
    R('c-ward', 4302, 15400, 81, 0),
    R('c-film', 4688, 38200, 24, 20000),
  ]

  for (let i = 0; i < 28; i++) {
    const name = `${FIRST[i]} ${LAST[i]}`
    const visits = int(1, 34)
    const spend = r(visits * between(1200, 3200))
    guestsList.push({
      id: newId(),
      name,
      email: `${FIRST[i].toLowerCase()}.${LAST[i].toLowerCase()}@example.com`,
      phone: rand() < 0.6 ? `+977 98${int(0, 6)}-${int(1000000, 9999999)}` : undefined,
      visits,
      spend,
      points: Math.floor(spend / 10000) - int(0, 20) * (visits > 10 ? 1 : 0),
      lastVisit: iso(daysAgo(int(0, 60), 19)),
      firstVisit: iso(daysAgo(int(60, 400), 19)),
      tags: [...(visits > 15 ? ['Regular'] : []), ...(rand() < 0.2 ? ['Vegetarian'] : []), ...(rand() < 0.15 ? ['Nut allergy'] : []), ...(rand() < 0.15 ? ['Rooftop'] : [])],
      consent: rand() < 0.7,
      notes: rand() < 0.2 ? pick(['Prefers the corner table on the rooftop.', 'Likes jhol momo extra spicy.', 'Celebrates anniversary in Poush.', 'Always orders masala chiya after the meal.']) : undefined,
    })
  }
  guestsList.forEach((g) => (g.points = Math.max(g.points, 0)))

  const comments: [number, string][] = [
    [5, 'Best jhol momo in Jhamsikhel. The achar is perfect.'],
    [5, 'Thakali set was generous and the dal refills kept coming.'],
    [4, 'Lovely rooftop at sunset. Mains took a little long.'],
    [2, 'Butter chicken was too salty and we waited 35 minutes.'],
    [5, 'Staff remembered our usual order. Felt like home.'],
    [4, 'Great sekuwa. Music was a bit loud.'],
    [3, 'Food good, but the bill took ages to arrive.'],
    [5, 'Juju dhau is a must. Will be back.'],
    [4, 'Paneer tikka was smoky and soft. Naan could be warmer.'],
    [1, 'Found a hair in the thukpa. Manager replaced it but still upsetting.'],
    [5, 'QR ordering made it so easy with a big group.'],
    [4, 'Good value for the Thakali set.'],
  ]
  const feedback: Feedback[] = comments.map(([rating, comment], i) => ({ id: newId(), guest: i % 3 === 0 ? 'Guest ••' + int(10, 99) : `${FIRST[i + 3]} ${LAST[i + 3]}`, rating, comment, at: iso(daysAgo(Math.floor(i / 2), 14 + (i % 7))), table: pick(tables).label, resolved: rating > 2 || i > 6 }))

  const bookings: Booking[] = [
    { id: newId(), name: 'Shrestha party', email: 'bibek.maharjan@example.com', party: 8, at: iso(daysAgo(0, 19, 30)), tableId: 't-8', status: 'confirmed', note: 'Birthday. Bringing a cake.' },
    { id: newId(), name: 'Priya Iyer', email: 'priya.iyer@example.com', party: 2, at: iso(daysAgo(0, 20)), tableId: 't-r5', status: 'confirmed', note: 'Rooftop, near the railing.' },
    { id: newId(), name: 'Rohan Sharma', email: 'rohan.sharma@example.com', party: 4, at: iso(daysAgo(0, 20, 30)), status: 'requested' },
    { id: newId(), name: 'Dawa Sherpa', email: 'dawa.sherpa@example.com', party: 3, at: iso(daysAgo(0, 13)), status: 'seated' },
    { id: newId(), name: 'Neha Singh', email: 'neha.singh@example.com', party: 2, at: iso(daysAgo(0, 12, 30)), status: 'no_show' },
    { id: newId(), name: 'Kathmandu Film Society', email: 'events@ktmfilm.example', party: 18, at: iso(daysAgo(-2, 18)), status: 'confirmed', note: 'Set menu, garden. Advance paid.' },
    { id: newId(), name: 'Arjun Bista', email: 'arjun.bista@example.com', party: 5, at: iso(daysAgo(-1, 19)), status: 'confirmed' },
    { id: newId(), name: 'Elina Tuladhar', email: 'elina.tuladhar@example.com', party: 2, at: iso(daysAgo(-1, 20, 15)), status: 'requested' },
    { id: newId(), name: 'Vikram Rao', email: 'vikram.rao@example.com', party: 6, at: iso(daysAgo(-3, 13)), status: 'confirmed', note: 'Vegetarian group.' },
    { id: newId(), name: 'Sabina Magar', email: 'sabina.magar@example.com', party: 4, at: iso(daysAgo(-1, 12)), status: 'cancelled' },
  ]
  const waitlist: WaitParty[] = [
    { id: newId(), name: 'Manish Khadka', party: 2, joinedAt: ago(12), quoted: 15, status: 'waiting' },
    { id: newId(), name: 'Aakriti Pandey', party: 4, joinedAt: ago(7), quoted: 20, status: 'notified' },
    { id: newId(), name: 'Tenzin Norbu', party: 6, joinedAt: ago(3), quoted: 35, status: 'waiting' },
  ]

  const events: AuditEvent[] = []
  const E = (at: string, actor: string, role: AuditEvent['role'], action: string, target: string, detail?: string, reason?: string) => events.push({ id: newId(), at, actor, role, action, target, detail, reason, device: pick(['Counter PC', 'Web · Chrome', 'iPhone 13', 'Galaxy A54', 'Web · Safari']) })
  for (let d = 14; d >= 1; d--) {
    E(iso(daysAgo(d, 9, 40)), 'Sujan Shrestha', 'admin', 'shift.open', 'Cash shift', 'Float रू 5,000')
    if (d % 3 === 0) E(iso(daysAgo(d, 13, int(0, 59))), 'Mina Lama', 'admin', 'item.void', `Bill #${4400 + d * 30}`, '1 × Masala chiya', 'Entered twice')
    if (d % 4 === 0) E(iso(daysAgo(d, 15, int(0, 59))), 'Rama', 'master_admin', 'menu.price', pick(menu).name, 'Price रू 260 → रू 280')
    if (d % 2 === 0) E(iso(daysAgo(d, 16, int(0, 59))), 'Bikash Gurung', 'kitchen_admin', 'stock.waste', pick(stock).name, '1.5 kg', 'Spoiled')
    if (d % 5 === 0) E(iso(daysAgo(d, 20, int(0, 59))), 'Sujan Shrestha', 'admin', 'bill.discount', `Bill #${4400 + d * 30 + 4}`, '10% off', 'Regular guest')
    if (d % 6 === 0) E(iso(daysAgo(d, 21, 10)), 'Rama', 'master_admin', 'bill.reprint', `Bill #${4400 + d * 30 + 9}`, 'Reprinted for guest', 'Guest lost the copy')
    E(iso(daysAgo(d, 22, 50)), pick(['Sujan Shrestha', 'Mina Lama']), 'admin', 'shift.close', 'Cash shift', 'Blind count recorded')
    E(iso(daysAgo(d - 1, 10, 15)), 'Sujan Shrestha', 'admin', 'clearance.close', `Day ${history[history.length - d].date}`)
  }
  E(iso(daysAgo(35, 11)), 'Rama', 'master_admin', 'person.revoke', 'Dipak Karki', 'Signed out of 2 devices', 'Left the job')
  E(iso(daysAgo(2, 11)), 'Rama', 'master_admin', 'person.invite', 'Nisha Thapa', 'Admin')
  E(iso(daysAgo(4, 12)), 'Rama', 'master_admin', 'guest.bonus', 'Aarati Shrestha', '+200 points', 'Tenth visit')
  E(iso(daysAgo(3, 18)), 'Rama', 'master_admin', 'settings.update', 'Service charge', '10%')
  E(iso(daysAgo(1, 20, 14)), 'Rama', 'master_admin', 'approval.approve', '15% off Table 4', undefined, 'Birthday')
  E(iso(daysAgo(2, 13, 52)), 'Rama', 'master_admin', 'approval.reject', 'Void 2 × Buff choila', undefined, 'Already served and eaten')
  E(shifts[0].openedAt, 'Sujan Shrestha', 'admin', 'shift.open', 'Cash shift', 'Float रू 5,000')
  E(ago(95), 'Mina Lama', 'admin', 'refund.request', `Bill #${yesterdayBill}`, 'रू 650', 'Dish quality')
  E(ago(6), 'Sujan Shrestha', 'admin', 'discount.request', 'Table R3', '20%', 'Regular guests')
  E(ago(3), 'Sujan Shrestha', 'admin', 'void.request', 'Table 5', '1 × Chicken sekuwa', 'Guest changed their mind')
  E(ago(40), 'Bikash Gurung', 'kitchen_admin', 'menu.unavailable', 'Yomari', 'Marked unavailable')
  events.sort((a, b) => b.at.localeCompare(a.at))

  const notices: Notice[] = [
    { id: newId(), at: ago(3), kind: 'approval', title: 'Void request on Table 5', body: 'Sujan asks to void 1 × Chicken sekuwa after cooking started.', href: '/approvals', read: false },
    { id: newId(), at: ago(6), kind: 'approval', title: 'Discount over the limit', body: 'Sujan asks for 20% off Table R3. The admin limit is 10%.', href: '/approvals', read: false },
    { id: newId(), at: ago(30), kind: 'stock', title: '12 items are running low', body: 'Mutton, butter, LPG and 9 more are below their minimum.', href: '/stock', read: false },
    { id: newId(), at: ago(70), kind: 'payable', title: '4 payables are overdue', body: 'KUKL water, Kalimati Fresh Veg, LPG and the ward fee.', href: '/payables', read: false },
    { id: newId(), at: ago(95), kind: 'approval', title: 'Refund request', body: 'Mina asks to refund रू 650 on bill #4780.', href: '/approvals', read: true },
    { id: newId(), at: iso(daysAgo(1, 22, 52)), kind: 'cash', title: 'Cash short by रू 120', body: 'Yesterday\'s shift closed 120 short of the expected count.', href: '/cash', read: true },
    { id: newId(), at: iso(daysAgo(1, 16)), kind: 'rating', title: 'A 2-star rating', body: '"Butter chicken was too salty and we waited 35 minutes."', href: '/guests', read: true },
  ]

  const itemId = (name: string) => menu.find((m) => m.name === name)!.id
  const specials: Special[] = [
    { id: 'sp-momo', title: 'Momo night', body: 'Every momo on the menu, folded in front of you, with five achars to try. Members get a free plate of jhol momo for the table.', at: iso(daysAgo(-3, 19)), art: 'momo', seats: 40 },
    { id: 'sp-thakali', title: 'Thakali Sunday lunch', body: 'A long table in the garden with the full Thakali set, refills on everything, and live sarangi.', at: iso(daysAgo(-5, 12, 30)), art: 'thali', seats: 24 },
    { id: 'sp-tongba', title: 'Tongba and stories', body: 'Warm tongba on the rooftop with a storyteller from Ilam. Seats are limited.', at: iso(daysAgo(-9, 18, 30)), art: 'chiya', seats: 18 },
  ]
  const demoBills: Tab[] = tabs.filter((t) => t.status === 'paid' && t.channel === 'dine_in').slice(0, 6).map((t, i) => {
    const back = (i * 9 + 3) * DAY
    return { ...structuredClone(t), id: newId(), openedAt: iso(new Date(t.openedAt).getTime() - back), closedAt: iso(new Date(t.closedAt!).getTime() - back), billNo: 4400 + i * 61, pointsPosted: Math.floor(t.payments.reduce((a, p) => a + p.amount, 0) / 10000) }
  })
  const ledger: PointsEntry[] = [
    { id: newId(), at: iso(daysAgo(70, 19)), points: 50, reason: 'Welcome to Puzzles' },
    ...demoBills.map((b) => ({ id: newId(), at: b.closedAt!, points: b.pointsPosted!, reason: `Bill #${b.billNo}`, billNo: b.billNo })),
    { id: newId(), at: iso(daysAgo(40, 20)), points: 30, reason: 'Challenge: three visits in a month' },
    { id: newId(), at: iso(daysAgo(35, 20)), points: 50, reason: 'Bonus from Puzzles: thank you for the review' },
    { id: newId(), at: iso(daysAgo(20, 20)), points: -40, reason: 'Redeemed: free masala chiya' },
  ].sort((a, b) => b.at.localeCompare(a.at))
  const offers: Offer[] = [
    { id: newId(), title: '20% off momo on Tuesdays', body: 'Any momo, any style, all day on Tuesdays. Show this at the counter.', code: 'MOMOTUE', kind: 'percent', value: 2000, source: 'campaign', at: iso(daysAgo(2, 10)), expiresAt: iso(daysAgo(-26, 23)) },
    { id: newId(), title: 'A free juju dhau', body: 'Because you came back three times this month.', code: 'RW-7Q2K', kind: 'item', value: 0, itemId: itemId('Juju dhau'), source: 'reward', at: iso(daysAgo(6, 21)), expiresAt: iso(daysAgo(-24, 23)) },
  ]
  const users: User[] = [
    {
      id: 'u-aarati',
      email: 'hire.ramaa+guest@gmail.com',
      name: 'Aarati Shrestha',
      username: 'aarati',
      birthday: `${String(((now.getMonth() + 1) % 12) + 1).padStart(2, '0')}-14`,
      diet: 'nonveg',
      allergies: ['peanuts'],
      likes: ['momo', 'newari', 'drinks'],
      spice: 2,
      drinks: [itemId('Masala chiya'), itemId('Mango lassi')],
      avoid: ['coriander'],
      party: 2,
      seating: 'rooftop',
      occasions: [{ label: 'Anniversary', date: '03-14' }],
      emailOffers: true,
      push: { orders: true, bookings: true, offers: true },
      onboarded: true,
      joinedAt: iso(daysAgo(70, 19)),
      points: ledger.reduce((a, e) => a + e.points, 0),
      ledger,
      favourites: [itemId('Jhol momo, chicken'), itemId('Buff choila'), itemId('Juju dhau')],
      usual: [
        { itemId: itemId('Jhol momo, chicken'), qty: 1, extra: 0 },
        { itemId: itemId('Masala chiya'), qty: 2, extra: 0 },
      ],
      bills: demoBills,
      offers,
      referralCode: 'AARATI',
      challengesDone: [],
      rated: [],
    },
  ]

  return {
    version: STATE_VERSION,
    seededOn: dayKey(now),
    settings,
    people,
    areas,
    tables,
    stations,
    categories,
    modGroups,
    menu,
    tabs,
    nextOrderNo: orderNo,
    nextBillNo: billNo,
    shifts,
    clearances,
    history,
    stock,
    suppliers,
    pos,
    nextPoNo: 313,
    waste,
    counts,
    payables,
    customers,
    receivables,
    guests: guestsList,
    feedback,
    bookings,
    waitlist,
    approvals,
    events,
    notices,
    ticketOrder: {},
    users,
    specials,
    loyalty: structuredClone(LOYALTY),
    campaigns: [],
    guestLinks: [],
  }
}

export { dayKey }
