function isDecimal(value: object): value is { toString(): string } {
  const ctor = value.constructor as { isDecimal?: (input: unknown) => boolean; name?: string } | undefined;
  if (typeof ctor?.isDecimal === 'function') return ctor.isDecimal(value);
  const name = ctor?.name ?? '';
  return name === 'Decimal' || name === 'Decimal2';
}

export function jsonSafe(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => jsonSafe(item));
  if (value && typeof value === 'object') {
    if (isDecimal(value)) return value.toString();
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, jsonSafe(item)]),
    );
  }
  return value;
}
