/** Presentation only: stable sports illustration for a catalogue item or snapshot. */
export function athlonProductImage(data: Record<string, unknown>, base: string): string {
  const name = typeof data.name === 'string' ? data.name : '';
  const vip = name.match(/\bVIP\s*([1-9]\d*)\b/i);
  let index = 0;
  if (vip) index = (Number(vip[1]) - 1) % 5;
  else for (const character of name) index = (index * 31 + character.charCodeAt(0)) % 5;
  return `${base}athlon-products-vip${index + 1}.webp`;
}
