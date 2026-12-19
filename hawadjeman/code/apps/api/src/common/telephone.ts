import { BadRequestException } from '@nestjs/common';

/**
 * Normalise un numéro au format international sans espaces.
 * "76 12 34 56" → "+22376123456" ; "0022376123456" → "+22376123456".
 * Un numéro local à 8 chiffres reçoit l'indicatif du Mali (+223).
 */
export function normaliserTelephone(brut: string, indicatifParDefaut = '223'): string {
  if (!brut) throw new BadRequestException('Numéro de téléphone obligatoire');
  let t = brut.replace(/[\s.\-()]/g, '');
  if (t.startsWith('00')) t = '+' + t.slice(2);
  if (/^\d{8}$/.test(t)) t = `+${indicatifParDefaut}${t}`;
  if (/^\d{9,15}$/.test(t)) t = '+' + t;
  if (!/^\+\d{9,15}$/.test(t)) {
    throw new BadRequestException(`Numéro de téléphone invalide : « ${brut} »`);
  }
  return t;
}
