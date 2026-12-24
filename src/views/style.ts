export interface Style { ascii: boolean; colour: boolean }
export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'dim' | 'bold';

const CODES: Record<Tone, number> = { good: 32, warn: 33, bad: 31, info: 36, dim: 2, bold: 1 };

export const paint = (style: Style, tone: Tone, text: string): string =>
  style.colour ? `\u001b[${CODES[tone]}m${text}\u001b[0m` : text;

const escape = (char: string): string =>
  [...Array(char.length).keys()].map((i) => `\\u${char.charCodeAt(i).toString(16).padStart(4, '0')}`).join('');

/** File names come from the repo, so they must not be able to control the terminal. */
export const safe = (style: Style, text: string): string =>
  text.replace(style.ascii ? /[^\x20-\x7e]/gu : /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, escape);

export const count = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const plural = (n: number, word: string): string => `${count(n)} ${word}${n === 1 ? '' : 's'}`;
export const bytes = (n: number): string => `${count(n)} B`;
export const tokens = (n: number): string => `~${count(n)}`;

/** Where a reader finds out why a fact is only assumed. The file is committed, unlike the notes it replaces. */
export const assumptionLink = (id: string): string => `https://github.com/nikitao13/honor/blob/main/ASSUMPTIONS.md#${id.toLowerCase()}`;
