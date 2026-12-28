export const NURSERY_CATEGORIES = [
  'Flowering Plants',
  'Flowers',
  'Medicinal Plants',
  'Foliage Plants',
  'Kitchen Garden',
];

export const FANCY_CATEGORIES = [
  'Fancy Pots',
  'Garden Decor',
];

export const CATEGORIES = [
  ...NURSERY_CATEGORIES,
  ...FANCY_CATEGORIES,
];

export const SEED_CATEGORIES = [
  { id: 'cat1', name: 'Flowering Plants', segment: 'Nursery', icon: 'flower-outline' },
  { id: 'cat2', name: 'Flowers', segment: 'Nursery', icon: 'rose-outline' },
  { id: 'cat3', name: 'Medicinal Plants', segment: 'Nursery', icon: 'medkit-outline' },
  { id: 'cat4', name: 'Foliage Plants', segment: 'Nursery', icon: 'leaf-outline' },
  { id: 'cat5', name: 'Kitchen Garden', segment: 'Nursery', icon: 'nutrition-outline' },
  { id: 'cat6', name: 'Fancy Pots', segment: 'Fancy', icon: 'cube-outline' },
  { id: 'cat7', name: 'Garden Decor', segment: 'Fancy', icon: 'sparkles-outline' },
];

export const SEED_CUSTOMERS = [
  {
    id: 'c1',
    name: 'Manikandan',
    phone: '+91 98765 43210',
    address: 'A12, Green Valley, Tiruvallur',
    gstin: '',
  },
  {
    id: 'c2',
    name: 'Lakshmi',
    phone: '+91 94422 10888',
    address: 'Flat 7B, Rose Garden Apt, Ambattur',
    gstin: '',
  },
  {
    id: 'c3',
    name: 'Naveen Kumar',
    phone: '+91 88800 90991',
    address: '2-3-4, Flower Market Road, Tirupur',
    gstin: '',
  },
];

export const SEED_ITEMS = [
  // Flowering plants (Nursery)
  {
    id: 'i1',
    name: 'Rose Plant (Red)',
    category: 'Flowering Plants',
    segment: 'Nursery',
    price: 250,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i2',
    name: 'Rose Plant (White)',
    category: 'Flowering Plants',
    segment: 'Nursery',
    price: 220,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i3',
    name: 'Marigold Bouquet',
    category: 'Flowers',
    segment: 'Nursery',
    price: 80,
    unit: 'bunch',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1508610048659-a06b669e3321?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i4',
    name: 'Gulmohar Plant',
    category: 'Flowering Plants',
    segment: 'Nursery',
    price: 300,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1463936575829-25148e1db1b8?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i5',
    name: 'Bougainvillaea (Pink)',
    category: 'Flowering Plants',
    segment: 'Nursery',
    price: 280,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1459411552884-841db9b3cc2a?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i6',
    name: 'Lotus Pot',
    category: 'Flowers',
    segment: 'Nursery',
    price: 350,
    unit: 'pot',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },

  // Medicinal plants (Nursery)
  {
    id: 'i7',
    name: 'Tulsi Plant',
    category: 'Medicinal Plants',
    segment: 'Nursery',
    price: 80,
    unit: 'each',
    gst: '0%',
    image_url: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i8',
    name: 'Aloe Vera Plant',
    category: 'Medicinal Plants',
    segment: 'Nursery',
    price: 120,
    unit: 'pot',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1509423350716-97f9360b4e09?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i9',
    name: 'Neem Sapling',
    category: 'Medicinal Plants',
    segment: 'Nursery',
    price: 90,
    unit: 'each',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i10',
    name: 'Curry Leaf Plant',
    category: 'Medicinal Plants',
    segment: 'Nursery',
    price: 60,
    unit: 'each',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1520412099551-62b6bafeb5bb?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },

  // Foliage / ornamental (Nursery)
  {
    id: 'i11',
    name: 'Money Plant (Golden)',
    category: 'Foliage Plants',
    segment: 'Nursery',
    price: 110,
    unit: 'pot',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i12',
    name: 'Snake Plant (Small)',
    category: 'Foliage Plants',
    segment: 'Nursery',
    price: 140,
    unit: 'pot',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1446071103084-c257b5f70672?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i13',
    name: 'Ficus Plant (Bonsai)',
    category: 'Foliage Plants',
    segment: 'Nursery',
    price: 220,
    unit: 'pot',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1545241047-6083a3684587?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i14',
    name: 'Money Tree (Large)',
    category: 'Foliage Plants',
    segment: 'Nursery',
    price: 190,
    unit: 'pot',
    gst: '5%',
    image_url: 'https://images.unsplash.com/photo-1512428813834-c702c7702b78?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },

  // Kitchen garden (Nursery)
  {
    id: 'i15',
    name: 'Tomato Sapling',
    category: 'Kitchen Garden',
    segment: 'Nursery',
    price: 35,
    unit: 'sapling',
    gst: '0%',
    image_url: 'https://images.unsplash.com/photo-1592841200221-a6898f307baa?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i16',
    name: 'Chilli Plant (Green)',
    category: 'Kitchen Garden',
    segment: 'Nursery',
    price: 30,
    unit: 'each',
    gst: '0%',
    image_url: 'https://images.unsplash.com/photo-1583119022894-919a68a3d0e3?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i17',
    name: 'Brinjal Plant',
    category: 'Kitchen Garden',
    segment: 'Nursery',
    price: 38,
    unit: 'each',
    gst: '0%',
    image_url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i18',
    name: 'Methi (Fenugreek) Seeds',
    category: 'Kitchen Garden',
    segment: 'Nursery',
    price: 15,
    unit: 'packet',
    gst: '0%',
    image_url: 'https://images.unsplash.com/photo-1530836369250-ef72a3f5cda8?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },

  // Fancy Pots & Garden Decor (Fancy)
  {
    id: 'i19',
    name: 'Ceramic Planter Pot',
    category: 'Fancy Pots',
    segment: 'Fancy',
    price: 380,
    unit: 'pot',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i20',
    name: 'Macrame Hanging Planter',
    category: 'Garden Decor',
    segment: 'Fancy',
    price: 420,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i21',
    name: 'Garden Solar Fairy Lights',
    category: 'Garden Decor',
    segment: 'Fancy',
    price: 550,
    unit: 'set',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i22',
    name: 'White Decorative Pebbles',
    category: 'Garden Decor',
    segment: 'Fancy',
    price: 160,
    unit: 'kg',
    gst: '12%',
    image_url: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i23',
    name: 'Glass Terrarium Bowl',
    category: 'Fancy Pots',
    segment: 'Fancy',
    price: 490,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1509423350716-97f9360b4e09?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i24',
    name: 'Bamboo Wind Chime',
    category: 'Garden Decor',
    segment: 'Fancy',
    price: 320,
    unit: 'each',
    gst: '12%',
    image_url: 'https://images.unsplash.com/photo-1463320898484-cdee8141c787?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i25',
    name: 'Brass Urli Bowl',
    category: 'Garden Decor',
    segment: 'Fancy',
    price: 850,
    unit: 'each',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
  {
    id: 'i26',
    name: 'Self-Watering Planter',
    category: 'Fancy Pots',
    segment: 'Fancy',
    price: 290,
    unit: 'pot',
    gst: '18%',
    image_url: 'https://images.unsplash.com/photo-1614594975525-e45190c55d0b?auto=format&fit=crop&w=400&q=80',

    stock: 25,
    min_stock: 5,
  },
];
