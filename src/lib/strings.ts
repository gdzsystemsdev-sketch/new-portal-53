export function safeTrim(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function safeArr<T>(val: unknown, map: (item: Record<string, unknown>, index: number) => T): T[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item, index) => (item && typeof item === 'object' && !Array.isArray(item) ? map(item as Record<string, unknown>, index) : null))
    .filter((item): item is T => item !== null);
}

export function safeObj(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}
