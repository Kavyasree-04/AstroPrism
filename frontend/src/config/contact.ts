/**
 * Set this to the astrologer's international WhatsApp number, including country code.
 * Use digits only, with no leading plus sign or separators. Leave empty until confirmed.
 */
export const ASTROPRISM_WHATSAPP_NUMBER = "";

export function getConfiguredWhatsAppNumber(): string | null {
  const configuredNumber = ASTROPRISM_WHATSAPP_NUMBER.trim();

  if (!/^\+?[0-9 ()-]+$/.test(configuredNumber)) {
    return null;
  }

  const digits = configuredNumber.replace(/\D/g, "");

  return digits.length >= 7 && digits.length <= 15 ? digits : null;
}

