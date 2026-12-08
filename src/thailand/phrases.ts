import { P } from './content';

export interface Phrase {
  ru: string;
  th: string;
  ro: string;
}

export const PHRASES: [string, Phrase[]][] = P.phrases.map(([title, list]) => [title, list.map((p) => ({ ru: p.ru, th: p.th, ro: p.rom }))]);
