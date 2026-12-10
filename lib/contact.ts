/** TODO(client): set the real WhatsApp number in international format, digits only, e.g. "233201234567". */
export const WHATSAPP_NUMBER = "233000000000";

export const INSTAGRAM_HANDLE = "ag.couture_estp";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}`;

export const whatsappOrderUrl = (productName: string): string =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hello AG Couture, I'd like to order the ${productName}.`)}`;
