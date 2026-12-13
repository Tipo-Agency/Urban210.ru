import { demoClub } from './demo';
import { onecClub } from './onec';
import type { ClubProvider } from './types';

// CLUB_PROVIDER=demo (по умолчанию) | 1c
export function club(): ClubProvider {
  return process.env.CLUB_PROVIDER === '1c' ? onecClub : demoClub;
}

export const isDemo = () => club().name === 'demo';

export * from './types';
