import {
  CATEGORIES,
  NURSERY_CATEGORIES,
  FANCY_CATEGORIES,
} from '../config/seedData';

export { CATEGORIES, NURSERY_CATEGORIES, FANCY_CATEGORIES };

export const CURRENCY = '₹';

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function now() {
  return Date.now();
}

export function money(n) {
  return (
    CURRENCY +
    Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function moneyRaw(n) {
  return Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelative(ts) {
  if (!ts) return '';
  const diff = Date.now() - Number(ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day ago`;
  return formatDate(ts);
}

export function truncate(str, len = 40) {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '…' : str;
}

export function plural(n, singular, pluralForm) {
  if (!pluralForm) pluralForm = singular + 's';
  return n === 1 ? singular : pluralForm;
}

export function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

export function debounce(fn, ms = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function formatPhone(phone) {
  return phone ? String(phone).replace(/[^\d+]/g, '') : '';
}

export function gstinPlaceholder() {
  return '22AAAAA0000A1Z5';
}

export function initials(name) {
  if (!name) return '?';
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function daySuffix(d) {
  const m = d % 100;
  if (m > 10 && m < 20) return 'th';
  switch (m % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

export function parseGstRate(gst) {
  if (typeof gst === 'number') return gst;
  if (!gst) return 0;
  const parsed = parseFloat(String(gst).replace('%', '').trim());
  return Number.isFinite(parsed) ? parsed : 0;
}
