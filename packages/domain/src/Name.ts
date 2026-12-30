export const nameKey = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase();

export const isBlank = (name: string): boolean => nameKey(name) === "";
