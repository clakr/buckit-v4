/** An email address as buckit compares it. */
export const emailKey = (email: string): string => email.trim().toLowerCase();

/** Whether this can be an email address. Only signing in with it shows that it is one. */
export const isEmail = (email: string): boolean =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
