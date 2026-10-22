const VARIANTS = ['black', 'white', 'blue', 'rose', 'purple'] as const;

/** Stable across catalogue sorting and immutable purchase/grant snapshots. */
export function productImage(data: Record<string, unknown>, photoBase: string, custom = true): string {
  if (custom && typeof data.image_url === 'string' && /^https:\/\//.test(data.image_url)) return data.image_url;
  const name = typeof data.name === 'string' ? data.name : '';
  const vip = name.match(/\bVIP\s*([1-9]\d*)\b/i);
  let index = 0;
  if (vip) index = (Number(vip[1]) - 1) % VARIANTS.length;
  else for (const character of name) index = (index * 31 + character.charCodeAt(0)) % VARIANTS.length;
  return `${photoBase}openi-vip-${VARIANTS[index]}.webp`;
}
