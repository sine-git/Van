import { UniteTarif } from '@prisma/client';
import { calculerPrix, EntreeCalcul } from './calcul';
import { instantLocal, prochaineOccurrence } from '../../common/temps';

function entree(partiel: Partial<EntreeCalcul>): EntreeCalcul {
  const debut = instantLocal('2027-03-12', '19:00');
  return {
    debut,
    fin: prochaineOccurrence(debut, '00:00'),
    finStandard: prochaineOccurrence(debut, '00:00'),
    nbPersonnes: 100,
    location: { libelle: 'Location Salle', montant: 1_500_000, unite: UniteTarif.FORFAIT },
    formuleDeco: null,
    options: [],
    prixHeureSup: 25_000,
    prestatairesExternes: false,
    montantCaution: 250_000,
    acomptePourcentage: 50,
    ...partiel,
  };
}

describe('Calcul du prix', () => {
  it('CA-03 : dîner de mariage 19h → 01h30 = 2 heures sup (50 000 FCFA)', () => {
    const debut = instantLocal('2027-03-12', '19:00');
    const r = calculerPrix(entree({ debut, fin: prochaineOccurrence(debut, '01:30') }));
    expect(r.heuresSup).toBe(2);
    const sup = r.lignes.find((l) => l.type === 'HEURE_SUP');
    expect(sup?.montant).toBe(50_000);
    expect(r.total).toBe(1_550_000);
  });

  it('CA-04 : anniversaire 18h → 00h30 = 1 heure sup (fin standard minuit)', () => {
    const debut = instantLocal('2027-03-12', '18:00');
    const r = calculerPrix(entree({ debut, fin: prochaineOccurrence(debut, '00:30'), finStandard: prochaineOccurrence(debut, '00:00') }));
    expect(r.heuresSup).toBe(1);
  });

  it('pas d’heure sup si l’événement finit avant la fin standard', () => {
    const debut = instantLocal('2027-03-12', '09:00');
    const r = calculerPrix(entree({ debut, fin: instantLocal('2027-03-12', '15:00'), finStandard: instantLocal('2027-03-12', '15:00') }));
    expect(r.heuresSup).toBe(0);
    expect(r.lignes.some((l) => l.type === 'HEURE_SUP')).toBe(false);
  });

  it('décoration facturée par personne', () => {
    const r = calculerPrix(entree({ nbPersonnes: 150, formuleDeco: { nom: 'Déco sur mesure', prixParPersonne: 40_000 } }));
    expect(r.lignes.find((l) => l.type === 'DECORATION')?.montant).toBe(6_000_000);
    expect(r.total).toBe(7_500_000);
  });

  it('acompte minimum = 50 % arrondi au franc supérieur', () => {
    const r = calculerPrix(entree({ location: { libelle: 'L', montant: 1_000_001, unite: UniteTarif.FORFAIT } }));
    expect(r.acompteMinimum).toBe(500_001);
  });

  it('paiement en ligne : acompte = 100 %', () => {
    const r = calculerPrix(entree({ acomptePourcentage: 100 }));
    expect(r.acompteMinimum).toBe(r.total);
  });

  it('CA-08 : caution ajoutée à part si prestataire externe, hors total', () => {
    const r = calculerPrix(entree({ prestatairesExternes: true }));
    expect(r.caution).toBe(250_000);
    expect(r.total).toBe(1_500_000);
  });

  it('option sur devis à 0 FCFA reste visible sur la facture', () => {
    const r = calculerPrix(entree({ options: [{ nom: 'Traiteur', prix: 0, unite: UniteTarif.PAR_PERSONNE, surDevis: true }] }));
    expect(r.lignes.find((l) => l.type === 'OPTION')?.libelle).toBe('Traiteur (sur devis)');
  });

  it('location à l’heure : heures normales seulement, les heures sup à part', () => {
    const debut = instantLocal('2027-03-12', '20:00');
    const r = calculerPrix(
      entree({
        debut,
        fin: prochaineOccurrence(debut, '01:00'),
        finStandard: prochaineOccurrence(debut, '00:00'),
        location: { libelle: 'Shooting', montant: 30_000, unite: UniteTarif.HEURE },
      }),
    );
    expect(r.lignes[0].quantite).toBe(4);
    expect(r.heuresSup).toBe(1);
  });
});
