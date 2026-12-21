export function parseVerificationInput(input: string) {
  const value = input.trim().toUpperCase();
  if (/^[A-F0-9]{32}$/.test(value)) return { kind: "token" as const, value: value.toLowerCase() };
  if (/^[A-Z0-9-]{4,80}$/.test(value)) return { kind: "number" as const, value };
  return { kind: "invalid" as const, value: value.slice(0, 80) };
}
