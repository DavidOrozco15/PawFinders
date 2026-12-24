import { compareTraits } from '../../functions/match.js';

import type { Match } from './matches';
import type { Post } from './posts';

export const isMatchUnread = ({ openedAt, dismissedAt }: Match) => !openedAt && !dismissedAt;

/** Las que siguen en duda. */
export const getOpenMatches = (matches: Match[] = []) =>
  matches.filter(({ dismissedAt }) => !dismissedAt);

/** "1 encontrada parecida". */
export const describeMatches = (amount: number) =>
  amount === 1 ? '1 encontrada parecida' : `${amount} encontradas parecidas`;

/** En qué se parecen: "Color parecido", "Mismo sexo". Lo que alguna no dice no se menciona. */
export function describeTraits(match: Match, post: Pick<Post, 'color' | 'sex'>): string[] {
  const { color, sex } = compareTraits(post, match);
  return [
    color === null ? 'No dicen el color' : 'Color parecido',
    ...(sex === null ? [] : [sex ? 'Mismo sexo' : 'Otro sexo']),
  ];
}
