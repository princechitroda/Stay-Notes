export const WHATSAPP_NUMBER = '917698799202';
// The catalogue link cannot carry a message, so orders use the wa.me/<number>?text= form.
export const WHATSAPP_CATALOG = `https://wa.me/c/${WHATSAPP_NUMBER}`;
export const whatsappMessage = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
