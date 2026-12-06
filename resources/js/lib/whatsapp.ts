const DEFAULT_WHATSAPP_NUMBER = import.meta.env.VITE_MOVARA_WHATSAPP_NUMBER || '628114100800';

export function buildWhatsAppUrl(message: string, phone: string = DEFAULT_WHATSAPP_NUMBER): string {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
