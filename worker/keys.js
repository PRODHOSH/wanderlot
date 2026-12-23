// Each browser proves who it is with a random key. Rooms only store its hash.
export const isKey = s => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s);

export async function hashKey(key) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
