// Room codes leave out letters and digits that look alike. 31^6 is about 887 million codes.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  LENGTH = 6,
  FAIR = 256 - (256 % LETTERS.length);

export const isCode = s => /^[A-HJKMNP-Z2-9]{6}$/.test(s);

export function newCode() {
  let code = '';
  while (code.length < LENGTH)
    for (const byte of crypto.getRandomValues(new Uint8Array(LENGTH)))
      if (byte < FAIR && code.length < LENGTH) code += LETTERS[byte % LETTERS.length];
  return code;
}
