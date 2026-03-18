/**
 * Format kobo amount to Naira display string
 * @param kobo - Amount in kobo (1 Naira = 100 kobo)
 * @returns Formatted string like "₦1,000.50"
 */
export function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Format Nigerian phone number for display
 * @param phone - Phone number string (11 digits)
 * @returns Formatted string like "0812 345 6789"
 */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length !== 11) return phone;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

/**
 * Format phone input as user types
 * @param value - Current input value
 * @returns Formatted value with spaces
 */
export function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

/**
 * Parse formatted phone to raw digits
 * @param formatted - Formatted phone string
 * @returns Raw 11-digit string
 */
export function parsePhone(formatted: string): string {
  return formatted.replace(/\D/g, "");
}

/**
 * Format order number for display
 * @param number - Order number (e.g., "SW-1234")
 * @returns Formatted order number
 */
export function formatOrderNumber(number: string): string {
  return number.toUpperCase();
}

/**
 * Format relative time (e.g., "2 hours ago")
 * @param date - Date to format
 * @returns Relative time string
 */
export function formatRelativeTime(date: Date | string): string {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return then.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
  });
}
