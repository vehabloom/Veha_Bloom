import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { message as antdMessage, confirm as antdConfirm } from '../components/antd';

const GENERIC_TITLE_RE = /^(success|error|warning|info|notice|alert)$/i;
const VALID_MESSAGE_TYPES = new Set(['error', 'success', 'warning', 'info']);

function resolveMessageType(title, text, type) {
  if (type && VALID_MESSAGE_TYPES.has(type)) {
    return type;
  }
  const combined = `${title || ''} ${text || ''}`;
  if (/error|fail|invalid|missing/i.test(combined)) {
    return 'error';
  }
  if (/warn|caution/i.test(combined)) {
    return 'warning';
  }
  if (/saved|success|paid|deleted|updated|exported|complete|sync/i.test(combined)) {
    return 'success';
  }
  return 'info';
}

function formatMessageText(title, text) {
  const cleanTitle = title != null ? String(title).trim() : '';
  const cleanText = text != null ? String(text).trim() : '';
  if (!cleanText) return cleanTitle;
  if (!cleanTitle || GENERIC_TITLE_RE.test(cleanTitle)) {
    return cleanText;
  }
  return `${cleanTitle}: ${cleanText}`;
}

export function confirmAction(title, text, options = {}) {
  const combined = `${title || ''} ${text || ''}`;
  return antdConfirm({
    title,
    content: text,
    danger: /delete|reset|clear|remove/i.test(combined),
    ...options,
  });
}

export function showMessage(title, text, type) {
  const resolvedType = resolveMessageType(title, text, type);
  const msg = formatMessageText(title, text);
  const fn = antdMessage[resolvedType] || antdMessage.info;
  fn(msg);
}

export async function exportCsvFile(filename, csvString) {
  if (Platform.OS === 'web') {
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return filename;
  }
  const path = FileSystem.cacheDirectory + filename;
  await FileSystem.writeAsStringAsync(path, csvString);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path);
  } else {
    showMessage('Saved', path);
  }
  return path;
}
