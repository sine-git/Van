import { court, masquerTelephone, masquerTexte, niveauxDeLog } from './journalisation';

describe('Journalisation : aucune donnée personnelle dans les logs', () => {
  it('masque le milieu d’un numéro', () => {
    expect(masquerTelephone('+22376123456')).toBe('+223****3456');
    expect(masquerTelephone('7612')).toBe('****');
  });

  it('masque numéros et e-mails dans un texte libre, sans toucher aux montants', () => {
    const t = masquerTexte('Numéro invalide : « 76 12 34 56 », a.b@exemple.com, minimum 1 500 000 FCFA');
    expect(t).not.toMatch(/76 12|exemple/);
    expect(t).toContain('1 500 000 FCFA');
  });

  it('raccourcit un UUID présent dans une adresse', () => {
    expect(masquerTexte('Cannot GET /x/9cac5b79-0dc5-4223-86b0-753436004085')).toBe('Cannot GET /x/9cac5b79');
  });

  it('raccourcit les UUID et garde les autres identifiants', () => {
    expect(court('9cac5b79-0dc5-4223-86b0-753436004085')).toBe('9cac5b79');
    expect(court('HEURE_SUP_PRIX')).toBe('HEURE_SUP_PRIX');
    expect(court(null)).toBe('-');
  });

  it('LOG_LEVEL règle les niveaux affichés', () => {
    const avant = process.env.LOG_LEVEL;
    process.env.LOG_LEVEL = 'warn';
    expect(niveauxDeLog()).toEqual(['error', 'warn']);
    if (avant === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = avant;
  });
});
