import type { NetworkShareInfo } from '../types/app';
import { buildWhatsAppUrl } from './pricing';

/**
 * Telefon ve tabletlerin bağlanabileceği en uygun bağlantı adresini belirler:
 * - Yerel PC (localhost / 127.0.0.1) üzerinden giriliyorsa, başka cihazlarda localhost
 *   çalışmayacağı için otomatik olarak dükkan Wi-Fi yerel IP adresini (http://192.168.x.x:3000) seçer.
 * - Canlı internet/bulut alan adı üzerinden giriliyorsa o güncel adresi kullanır.
 */
export function resolveShareableAppUrl(
  browserOrigin: string,
  networkInfo?: NetworkShareInfo
): string {
  const origin = (browserOrigin || '').trim().replace(/\/+$/, '');
  const localUrls = networkInfo?.localUrls || [];
  const preferredLan = localUrls.find(
    (u) => !u.includes('localhost') && !u.includes('127.0.0.1')
  );

  const isLocalHost =
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) || !origin;

  if (isLocalHost) {
    return preferredLan || localUrls[0] || origin || 'http://localhost:3000';
  }
  return origin;
}

export interface TechnicianInviteInput {
  name: string;
  code: string;
  password?: string;
  appUrl: string;
  shopName?: string;
}

export function buildTechnicianInviteMessage(input: TechnicianInviteInput): string {
  const shop = input.shopName || 'EYÜPOĞULLARI MOTORSİKLET';
  const lines = [
    `Merhaba ${input.name}, ${shop} servis sistemine personel kaydın oluşturuldu.`,
    '',
    `Bağlantı Adresi (Telefon/Tablet/PC): ${input.appUrl}`,
    `Teknisyen Kodu: ${input.code}`,
  ];

  if (input.password && input.password.trim()) {
    lines.push(`Gizli Şifren: ${input.password.trim()}`);
  } else {
    lines.push('Şifren: Patronun tanımladığı şifre ile giriş yapabilirsin.');
  }

  lines.push(
    '',
    'Telefon veya tabletinden bu bağlantıyı açıp kod ve şifrenle giriş yapabilirsin. Dükkan içindeyken aynı Wi-Fi ağına bağlı olman yeterlidir.'
  );

  return lines.join('\n');
}

export function buildTechnicianWhatsAppInviteUrl(
  phone: string,
  input: TechnicianInviteInput
): string {
  return buildWhatsAppUrl(phone, buildTechnicianInviteMessage(input));
}
