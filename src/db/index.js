// Metro resolves ./db to index.native.js on iOS/Android and index.web.js on Web.
// This file provides shared constants and a fallback re-export for non-Metro tooling.
export {
  SEED_ITEMS,
  SEED_CUSTOMERS,
  SEED_CATEGORIES,
  CATEGORIES,
  NURSERY_CATEGORIES,
  FANCY_CATEGORIES,
} from '../config/seedData';
export * from './index.web';
