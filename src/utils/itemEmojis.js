export const CATEGORY_IMAGE_FALLBACKS = {
  'Flowering Plants':
    'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=400&q=80',
  Flowers:
    'https://images.unsplash.com/photo-1508610048659-a06b669e3321?auto=format&fit=crop&w=400&q=80',
  'Medicinal Plants':
    'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=400&q=80',
  'Foliage Plants':
    'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=400&q=80',
  'Kitchen Garden':
    'https://images.unsplash.com/photo-1592841200221-a6898f307baa?auto=format&fit=crop&w=400&q=80',
  'Fancy Pots':
    'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=400&q=80',
  'Garden Decor':
    'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?auto=format&fit=crop&w=400&q=80',
  default:
    'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=400&q=80',
};

export const CATEGORY_ICONS = {
  'Flowering Plants': { name: 'flower-outline', color: '#E11D48' },
  Flowers: { name: 'flower', color: '#F59E0B' },
  'Medicinal Plants': { name: 'medkit-outline', color: '#10B981' },
  'Foliage Plants': { name: 'leaf-outline', color: '#16A34A' },
  'Kitchen Garden': { name: 'nutrition-outline', color: '#EA580C' },
  'Fancy Pots': { name: 'cube-outline', color: '#8B5CF6' },
  'Garden Decor': { name: 'sparkles-outline', color: '#EC4899' },
  default: { name: 'leaf-outline', color: '#22C55E' },
};

export function getItemImageUrl(item) {
  if (item && typeof item === 'object' && item.image_url) {
    return item.image_url;
  }
  const category = typeof item === 'string' ? item : item?.category;
  return CATEGORY_IMAGE_FALLBACKS[category] || CATEGORY_IMAGE_FALLBACKS.default;
}

export function getCategoryIcon(category) {
  return CATEGORY_ICONS[category] || CATEGORY_ICONS.default;
}

// Safe no-emoji stub for backwards compatibility
export function itemEmojis() {
  return '';
}

export default itemEmojis;
