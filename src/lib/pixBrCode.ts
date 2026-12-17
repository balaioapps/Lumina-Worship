import type { PixOfferConfig } from '../types/worship';

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function sanitizeAscii(input: string, maxLen: number, fallback: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 .\-/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const safe = normalized || fallback;
  return safe.slice(0, maxLen).toUpperCase();
}

/**
 * Normalizes a Brazilian PIX key while keeping emails, random UUIDs,
 * E.164 phone numbers (+55...), CPF (11 digits) and CNPJ (14 digits) valid.
 */
export function normalizePixKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Email or EVP random UUID key
  if (trimmed.includes('@') || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return trimmed;
  }

  // Phone with explicit + prefix
  if (trimmed.startsWith('+')) {
    return `+${trimmed.replace(/\D/g, '')}`;
  }

  // Formatted CPF or CNPJ -> strip punctuation so banking apps accept it reliably
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (/^[\d.\-\/()\s]+$/.test(trimmed)) {
    if (digitsOnly.length === 11 || digitsOnly.length === 14) {
      return digitsOnly;
    }
  }

  return trimmed;
}

/**
 * Standard CRC16-CCITT (polynomial 0x1021, initial value 0xFFFF) required by EMVCo / Banco Central BR Code.
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates an official EMVCo PIX BR Code string (static QR Code, open amount)
 * compatible with all Brazilian banking apps (Nubank, Itaú, Bradesco, BB, Caixa, Inter, Santander, etc.).
 */
export function buildPixBrCode(config: PixOfferConfig): string {
  const pixKey = normalizePixKey(config.pixKey);
  if (!pixKey) return '';

  const merchantAccountInfo = tlv('00', 'br.gov.bcb.pix') + tlv('01', pixKey);
  const merchantName = sanitizeAscii(config.merchantName, 25, 'IGREJA');
  const merchantCity = sanitizeAscii(config.merchantCity, 15, 'BRASIL');
  const additionalData = tlv('05', '***');

  const payloadWithoutCrc =
    tlv('00', '01') +
    tlv('26', merchantAccountInfo) +
    tlv('52', '0000') +
    tlv('53', '986') +
    tlv('58', 'BR') +
    tlv('59', merchantName) +
    tlv('60', merchantCity) +
    tlv('62', additionalData) +
    '6304';

  const crc = computeCrc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
