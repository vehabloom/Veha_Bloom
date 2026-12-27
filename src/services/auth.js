import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_KEY = 'veha_user';

const ACCOUNTS = [
  { email: 'owner@veha',   password: 'admin123', pin: '1234', role: 'owner',   name: 'Owner' },
  { email: 'cashier@veha', password: 'cash123',  pin: '2233', role: 'cashier', name: 'Cashier' },
];

function toPublicUser(account) {
  return {
    email: account.email,
    name: account.name,
    role: account.role,
  };
}

export async function loginWithPassword(email, password) {
  const normalized = String(email || '').trim().toLowerCase();
  const account = ACCOUNTS.find((a) => a.email === normalized);
  if (!account || account.password !== String(password || '')) {
    throw new Error('Invalid email or password');
  }
  const user = toPublicUser(account);
  await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(user));
  return user;
}

export async function loginWithPin(pin) {
  const normalized = String(pin || '').trim();
  const account = ACCOUNTS.find((a) => a.pin === normalized);
  if (!account) {
    throw new Error('Invalid PIN');
  }
  const user = toPublicUser(account);
  await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(user));
  return user;
}

export async function getCurrentUser() {
  try {
    const raw = await AsyncStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? parsed : null;
  } catch (e) {
    return null;
  }
}

export async function logout() {
  await AsyncStorage.removeItem(AUTH_KEY);
}
