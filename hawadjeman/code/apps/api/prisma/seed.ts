/**
 * Données de départ, tirées des notes et du cahier des charges.
 * Relançable sans risque : chaque élément est créé s'il manque, jamais écrasé.
 * Les valeurs marquées « À VALIDER » sont des valeurs provisoires (cahier, section 12).
 *
 *   npm run db:seed
 */
import { PrismaClient, UniteTarif } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PARAMETRES: Record<string, [string, string]> = {
  HEURE_SUP_PRIX: ['25000', "Prix d'une heure supplémentaire (FCFA), toute heure entamée est due"],
  BATTEMENT_HEURES: ['3', 'Heures obligatoires entre deux événements sur une même zone'],
  HEURE_OUVERTURE: ['09:00', "Heure avant laquelle aucun événement ne peut commencer"],
  HEURE_LIMITE_JOUR: ['00:00', 'Fin standard sans créneau (00:00 = minuit) ; au-delà, heures sup'],
  CAUTION_MONTANT: ['250000', 'Caution exigée si traiteur ou décorateur externe (FCFA)'],
  ACOMPTE_POURCENTAGE: ['50', 'Acompte minimum au guichet (%)'],
  BLOCAGE_EN_LIGNE_MINUTES: ['15', 'Durée pendant laquelle un créneau est retenu pendant le paiement en ligne'],
  BLOCAGE_VIREMENT_HEURES: ['48', 'Durée pendant laquelle un créneau est retenu en attente de virement'],
  SEUIL_ANNULATIONS_ALERTE: ['2', "Nombre d'annulations à partir duquel le client est signalé"],
  EXIGER_TOTAL_CLIENT_A_RISQUE: ['false', 'Exiger un paiement à 100 % pour les clients signalés'],
  RAPPELS_SOLDE_JOURS: ['7,3,1', 'Jours avant la date limite du solde où un rappel est envoyé'],
  DELAI_SOLDE_JOURS: ['7', 'Le solde doit être payé ce nombre de jours avant l’événement (plus tard : paiement intégral exigé)'],
  NOM_ETABLISSEMENT: ['HAWA DJEMAN PRESTIGE', 'Nom affiché sur les factures'],
  ADRESSE_ETABLISSEMENT: ['Kalaban Adékéné, Bamako, Mali', 'Adresse affichée sur les factures'],
  TELEPHONE_ETABLISSEMENT: ['', 'Téléphone affiché sur les factures'],
  EMAIL_ETABLISSEMENT: ['', 'E-mail affiché sur les factures'],
  RCCM_ETABLISSEMENT: ['', 'RCCM / NIF affiché sur les factures'],
  COORDONNEES_VIREMENT: ['Coordonnées bancaires à renseigner par la direction', 'Banque, IBAN/RIB communiqués au client qui paie par virement'],
};

const CGU_TEXTE = `1. Réservation. Toute réservation est nominative. Elle est ferme dès le versement d'un acompte d'au moins 50 % au guichet, ou du paiement intégral en ligne.
2. Solde. Le solde doit être réglé au plus tard 7 jours avant l'événement ; pour un événement plus proche, le paiement intégral est exigé à la réservation. À défaut, la réservation est annulée automatiquement et la date est remise à disposition.
3. Annulation. En cas d'annulation par le client, l'acompte versé reste acquis à HAWA DJEMAN, sauf accord écrit de la direction.
4. Horaires. Les horaires réservés doivent être respectés. Tout dépassement de l'heure de fin prévue, et toute heure au-delà de minuit, donne lieu à la facturation d'heures supplémentaires au tarif en vigueur, toute heure entamée étant due.
5. Prestataires externes. Le recours à un traiteur ou à un décorateur extérieur à HAWA DJEMAN entraîne le versement d'une caution destinée à couvrir les frais de nettoyage et d'entretien. Elle est restituée après état des lieux, déduction faite des frais constatés.
6. Tenue et publicité. Les prestataires extérieurs portent obligatoirement la tenue HAWA DJEMAN. Aucune publicité, banderole, carte ou signalétique d'un autre établissement n'est autorisée sans validation préalable et écrite de HAWA DJEMAN.
7. Capacité. Le nombre de personnes déclaré ne peut pas dépasser la capacité de la zone réservée.
8. Dégradations. Le client est responsable des dégradations causées par ses invités et ses prestataires.
9. Droit à l'image. Si le client l'a autorisé, HAWA DJEMAN peut filmer ou photographier l'événement et utiliser ces images pour sa propre communication. Les images ne seront jamais utilisées à des fins malveillantes ni cédées à des tiers. Le client peut retirer son autorisation à tout moment.
10. Données personnelles. Les données collectées (nom, prénom, téléphone, e-mail) servent uniquement à la gestion des réservations et ne sont pas transmises à des tiers.`;

const DROIT_IMAGE =
  "Autorisez-vous HAWA DJEMAN à filmer ou photographier l'événement et à utiliser ces images pour sa communication ? Les images ne seront jamais utilisées à des fins malveillantes ni cédées à des tiers.";

async function main() {
  // Paramètres
  for (const [cle, [valeur, description]] of Object.entries(PARAMETRES)) {
    await prisma.parametre.upsert({ where: { cle }, update: {}, create: { cle, valeur, description } });
  }

  // CGU
  await prisma.conditionsGenerales.upsert({
    where: { version: 1 },
    update: {},
    create: { version: 1, texte: CGU_TEXTE, texteDroitImage: DROIT_IMAGE },
  });

  // Zones — capacités et tarifs À VALIDER
  const zones = [
    { code: 'SALLE', nom: 'Salle', capacite: 500, ordre: 1, description: 'Grande salle climatisée pour mariages, galas, séminaires et conférences.' },
    { code: 'JARDIN', nom: 'Jardin', capacite: 300, ordre: 2, description: 'Espace plein air pour réceptions, cocktails et cérémonies.' },
    { code: 'PISCINE', nom: 'Piscine', capacite: 150, ordre: 3, description: 'Espace piscine pour anniversaires, after parties et soirées.' },
  ];
  for (const z of zones) {
    await prisma.zone.upsert({ where: { code: z.code }, update: {}, create: z });
  }

  // Types d'événements et créneaux
  const types = [
    { code: 'SEMINAIRE', nom: 'Séminaire', ordre: 1, creneaux: [] as Array<[string, string, string, string]> },
    {
      code: 'MARIAGE', nom: 'Mariage', ordre: 2,
      creneaux: [
        ['DEJEUNER', 'Déjeuner', '09:00', '15:00'],
        ['DINER', 'Dîner', '19:00', '00:00'],
        ['COCKTAIL', 'Cocktail (horaires à valider)', '16:00', '20:00'],
      ] as Array<[string, string, string, string]>,
    },
    { code: 'ANNIVERSAIRE', nom: 'Anniversaire', ordre: 3, creneaux: [] },
    { code: 'AFTER_PARTY', nom: 'After Party', ordre: 4, creneaux: [['SOIREE', 'Soirée', '20:00', '00:00']] as Array<[string, string, string, string]> },
    { code: 'AUTRE', nom: 'Autre événement', ordre: 5, libelleLibre: true, creneaux: [] },
    { code: 'SHOOTING', nom: 'Shooting', ordre: 6, zoneObligatoire: false, bloqueZone: false, creneaux: [] },
  ];
  for (const t of types) {
    const { creneaux, ...data } = t;
    const type = await prisma.typeEvenement.upsert({ where: { code: t.code }, update: {}, create: data });
    for (const [i, [code, libelle, heureDebut, heureFinStandard]] of creneaux.entries()) {
      await prisma.creneau.upsert({
        where: { typeEvenementId_code: { typeEvenementId: type.id, code } },
        update: {},
        create: { typeEvenementId: type.id, code, libelle, heureDebut, heureFinStandard, ordre: i + 1 },
      });
    }
  }

  // Tarifs de location — À VALIDER (les notes ne donnent aucun prix de location)
  if ((await prisma.tarif.count()) === 0) {
    const prixZone: Record<string, number> = { SALLE: 1_500_000, JARDIN: 750_000, PISCINE: 500_000 };
    const allZones = await prisma.zone.findMany();
    const allTypes = await prisma.typeEvenement.findMany();
    for (const type of allTypes) {
      if (!type.zoneObligatoire) {
        await prisma.tarif.create({ data: { typeEvenementId: type.id, montant: 100_000, unite: UniteTarif.FORFAIT } });
        continue;
      }
      for (const zone of allZones) {
        await prisma.tarif.create({
          data: { typeEvenementId: type.id, zoneId: zone.id, montant: prixZone[zone.code] ?? 500_000, unite: UniteTarif.FORFAIT },
        });
      }
    }
  }

  // Séminaire en salle : 750 000 FCFA jusqu'à 100 personnes, puis 7 500 FCFA par personne en plus.
  {
    const sem = await prisma.typeEvenement.findUniqueOrThrow({ where: { code: 'SEMINAIRE' } });
    const salle = await prisma.zone.findUniqueOrThrow({ where: { code: 'SALLE' } });
    const actuel = await prisma.tarif.findFirst({ where: { typeEvenementId: sem.id, zoneId: salle.id, creneauId: null, valideAu: null } });
    if (actuel && !actuel.personnesIncluses) {
      await prisma.tarif.update({ where: { id: actuel.id }, data: { montant: 750_000, unite: UniteTarif.FORFAIT, personnesIncluses: 100, prixPersonneSup: 7_500 } });
    }
  }

  // « Tout l'espace » : salle, jardin et piscine réservés ensemble.
  // Prix de départ = somme des trois espaces pour chaque type — À VALIDER par la direction.
  if (!(await prisma.zone.findUnique({ where: { code: 'COMPLEXE' } }))) {
    const simples = await prisma.zone.findMany({ where: { toutLeSite: false } });
    const complexe = await prisma.zone.create({
      data: {
        code: 'COMPLEXE', nom: "Tout l'espace", toutLeSite: true, ordre: 4,
        capacite: simples.reduce((s, z) => s + z.capacite, 0),
        description: 'Salle, jardin et piscine rien que pour vous : le complexe entier privatisé.',
      },
    });
    const enVigueur = await prisma.tarif.findMany({ where: { valideAu: null, creneauId: null, zoneId: { in: simples.map((z) => z.id) } } });
    for (const typeId of new Set(enVigueur.map((t) => t.typeEvenementId))) {
      const duType = enVigueur.filter((t) => t.typeEvenementId === typeId && t.unite === UniteTarif.FORFAIT);
      if (duType.length !== simples.length) continue;
      await prisma.tarif.create({
        data: { typeEvenementId: typeId, zoneId: complexe.id, montant: duType.reduce((s, t) => s + t.montant, 0), unite: UniteTarif.FORFAIT },
      });
    }
  }

  // Formules de décoration (prix par personne, tirés des notes ; Déco VIP À VALIDER)
  const formules = [
    { code: 'BASE', nom: 'Déco de base', prixParPersonne: 20_000, ordre: 1 },
    { code: 'VIP', nom: 'Déco VIP', prixParPersonne: 20_000, ordre: 2 },
    { code: 'SUR_MESURE', nom: 'Déco sur mesure', prixParPersonne: 40_000, ordre: 3 },
  ];
  for (const f of formules) {
    await prisma.formuleDeco.upsert({ where: { code: f.code }, update: {}, create: f });
  }

  // Options — prix À VALIDER
  const tousTypes = await prisma.typeEvenement.findMany({ where: { bloqueZone: true } });
  const seminaire = await prisma.typeEvenement.findUniqueOrThrow({ where: { code: 'SEMINAIRE' } });
  await prisma.optionPrestation.upsert({
    where: { code: 'TRAITEUR' },
    update: {},
    create: {
      code: 'TRAITEUR', nom: 'Service traiteur HAWA DJEMAN', prix: 0, unite: UniteTarif.PAR_PERSONNE, surDevis: true,
      description: 'Prix fixé sur devis',
      types: { connect: tousTypes.map((t) => ({ id: t.id })) },
    },
  });
  await prisma.optionPrestation.upsert({
    where: { code: 'PROJECTEUR' },
    update: {},
    create: {
      code: 'PROJECTEUR', nom: 'Projecteur', prix: 0, unite: UniteTarif.FORFAIT,
      description: 'Prix à fixer par la direction',
      types: { connect: [{ id: seminaire.id }] },
    },
  });

  // Repas du séminaire, facultatifs, facturés par participant — prix À VALIDER
  for (const [code, nom, prix] of [['PETIT_DEJEUNER', 'Petit-déjeuner', 2_500], ['PAUSE_DEJEUNER', 'Pause déjeuner', 5_000]] as const) {
    await prisma.optionPrestation.upsert({
      where: { code },
      update: {},
      create: { code, nom, prix, unite: UniteTarif.PAR_PERSONNE, description: 'Facultatif, par participant', types: { connect: [{ id: seminaire.id }] } },
    });
  }

  // Textes du site
  const contenus: Record<string, string> = {
    heroEyebrow: 'KALABAN ADÉKÉNÉ • BAMAKO, MALI',
    heroTitle: "L'écrin d'exception pour vos événements inoubliables",
    heroSubtitle:
      'Mariages, anniversaires, séminaires, after parties ou shootings : découvrez la salle, le jardin et la piscine de Hawa Djeman Prestige.',
  };
  for (const [cle, valeur] of Object.entries(contenus)) {
    await prisma.contenuSite.upsert({ where: { cle }, update: {}, create: { cle, valeur } });
  }

  // Comptes
  const comptes = [
    { identifiant: process.env.SEED_ADMIN_IDENTIFIANT || 'admin', motDePasse: process.env.SEED_ADMIN_PASSWORD, nom: 'Administrateur', role: 'ADMIN' as const },
    { identifiant: process.env.SEED_CAISSIERE_IDENTIFIANT || 'caisse1', motDePasse: process.env.SEED_CAISSIERE_PASSWORD, nom: 'Caissière 1', role: 'CAISSIERE' as const },
  ];
  for (const c of comptes) {
    if (!c.motDePasse) {
      console.warn(`Compte « ${c.identifiant} » non créé : mot de passe absent du fichier .env`);
      continue;
    }
    const existe = await prisma.utilisateur.findUnique({ where: { identifiant: c.identifiant } });
    if (!existe) {
      await prisma.utilisateur.create({
        data: { identifiant: c.identifiant, nom: c.nom, role: c.role, motDePasseHash: await bcrypt.hash(c.motDePasse, 10) },
      });
      console.log(`Compte « ${c.identifiant} » (${c.role}) créé — mot de passe dans le fichier .env`);
    }
  }

  console.log('Données de départ en place.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
