/**
 * Critères d'acceptation du cahier des charges (section 14), testés de bout en bout
 * sur une vraie base PostgreSQL (hawadjeman_test, recréée à chaque lancement).
 *
 *   npm run test:e2e
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma.service';
import { configurer } from '../src/main';
import { ReservationsService } from '../src/modules/reservations/reservations.service';

let app: INestApplication;
let prisma: PrismaService;
let http: any;
let caisse: string;
let admin: string;
let cat: any;

// Une date dans le futur proche, différente pour chaque test grâce au décalage.
const base = new Date();
base.setUTCDate(base.getUTCDate() + 40);
const jour = (decalage: number) => {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + decalage);
  return d.toISOString().slice(0, 10);
};
let telephoneSuivant = 70000000;
const client = () => ({ telephone: String(telephoneSuivant++), nom: 'Traoré', prenom: 'Awa' });

const zone = (code: string) => cat.zones.find((z: any) => z.code === code).id;
const type = (code: string) => cat.types.find((t: any) => t.code === code);
const creneau = (typeCode: string, code: string) => type(typeCode).creneaux.find((c: any) => c.code === code).id;

function demande(p: Partial<any> = {}) {
  return {
    typeEvenementId: type('ANNIVERSAIRE').id,
    zoneId: zone('SALLE'),
    date: jour(0),
    heureDebut: '18:00',
    heureFin: '23:00',
    nbPersonnes: 100,
    client: client(),
    droitImage: true,
    cguAcceptees: true,
    ...p,
  };
}

/** Le devis ne prend que la demande, pas les coordonnées du client. */
function pourDevis(d: any) {
  const { client: _c, droitImage: _d, cguAcceptees: _g, notes: _n, mode: _m, paiement: _p, ...reste } = d;
  return reste;
}

const post = (url: string, jeton: string | null, corps: any) => {
  const r = request(http).post(`/api/v1${url}`).send(corps);
  return jeton ? r.set('authorization', `Bearer ${jeton}`) : r;
};
const get = (url: string, jeton: string | null) => {
  const r = request(http).get(`/api/v1${url}`);
  return jeton ? r.set('authorization', `Bearer ${jeton}`) : r;
};

async function guichet(p: Partial<any> = {}, montant?: number) {
  const d = demande(p);
  const devis = await post('/guichet/devis', caisse, pourDevis(d));
  if (devis.status !== 201) throw new Error(`Devis refusé (${devis.status}) : ${JSON.stringify(devis.body)}`);
  return post('/guichet/reservations', caisse, { ...d, paiement: { moyen: 'ESPECES', montant: montant ?? devis.body.acompteMinimum } });
}

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication<NestExpressApplication>({ rawBody: true });
  await configurer(app as NestExpressApplication);
  await app.init();
  http = app.getHttpServer();
  prisma = app.get(PrismaService);

  const connexion = async (identifiant: string, motDePasse: string) =>
    (await post('/auth/connexion', null, { identifiant, motDePasse })).body.jeton as string;
  caisse = await connexion(process.env.SEED_CAISSIERE_IDENTIFIANT || 'caisse1', process.env.SEED_CAISSIERE_PASSWORD!);
  admin = await connexion(process.env.SEED_ADMIN_IDENTIFIANT || 'admin', process.env.SEED_ADMIN_PASSWORD!);
  expect(caisse).toBeTruthy();
  expect(admin).toBeTruthy();
  cat = (await get('/public/catalogue', null)).body;
  await post('/caisse/session/ouverture', caisse, { fondInitial: 50_000 });
  await post('/caisse/session/ouverture', admin, { fondInitial: 0 });
});

afterAll(async () => {
  await app.close();
});

describe('Disponibilité', () => {
  it('CA-01 : cinq validations simultanées du même créneau → une seule réussit', async () => {
    const d = demande({ date: jour(1) });
    const { body: devis } = await post('/guichet/devis', caisse, pourDevis(d));
    const reponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        post('/guichet/reservations', caisse, { ...d, client: client(), paiement: { moyen: 'ESPECES', montant: devis.acompteMinimum } }),
      ),
    );
    const codes = reponses.map((r) => r.status).sort();
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(4);
  });

  it('CA-02 : battement de 3 h après un déjeuner 09h-15h (17h refusé, 18h accepté)', async () => {
    const date = jour(2);
    const dej = await guichet({ typeEvenementId: type('MARIAGE').id, creneauId: creneau('MARIAGE', 'DEJEUNER'), date, heureDebut: '09:00', heureFin: '15:00' });
    expect(dej.status).toBe(201);
    const a17 = await guichet({ date, heureDebut: '17:00', heureFin: '23:00' });
    expect(a17.status).toBe(409);
    const a18 = await guichet({ date, heureDebut: '18:00', heureFin: '23:00' });
    expect(a18.status).toBe(201);
  });

  it('zones indépendantes : même horaire au Jardin pendant que la Salle est prise', async () => {
    const date = jour(3);
    expect((await guichet({ date })).status).toBe(201);
    expect((await guichet({ date, zoneId: zone('JARDIN') })).status).toBe(201);
  });

  it('« Tout l’espace » bloque salle, jardin et piscine, et chacune d’elles le bloque', async () => {
    const date = jour(25);
    expect((await guichet({ date, zoneId: zone('COMPLEXE'), nbPersonnes: 600 })).status).toBe(201);
    expect((await guichet({ date })).status).toBe(409);
    expect((await guichet({ date, zoneId: zone('PISCINE'), nbPersonnes: 50 })).status).toBe(409);

    const autreJour = jour(28); // loin du 25 : la fenêtre des disponibilités déborde sur la veille
    expect((await guichet({ date: autreJour, zoneId: zone('JARDIN') })).status).toBe(201);
    expect((await guichet({ date: autreJour, zoneId: zone('COMPLEXE') })).status).toBe(409);
    const { body: dispo } = await get(`/public/disponibilites?date=${autreJour}`, null);
    expect(dispo.find((d: any) => d.code === 'COMPLEXE').plagesPrises.length).toBe(1);
    expect(dispo.find((d: any) => d.code === 'SALLE').plagesPrises.length).toBe(0);
  });

  it('refuse un début avant l’ouverture (09h) et une capacité dépassée', async () => {
    expect((await post('/guichet/devis', caisse, pourDevis(demande({ heureDebut: '08:00' })))).status).toBe(400);
    expect((await post('/guichet/devis', caisse, pourDevis(demande({ zoneId: zone('PISCINE'), nbPersonnes: 10_000 })))).status).toBe(400);
  });

  it('fermeture exceptionnelle : créneau refusé', async () => {
    const date = jour(4);
    const debut = new Date(`${date}T00:00:00Z`).toISOString();
    const fin = new Date(`${date}T23:59:00Z`).toISOString();
    expect((await post('/admin/fermetures', admin, { zoneId: zone('PISCINE'), debut, fin, motif: 'Travaux' })).status).toBe(201);
    const r = await guichet({ date, zoneId: zone('PISCINE'), nbPersonnes: 50 });
    expect(r.status).toBe(409);
    expect(r.body.message).toContain('Travaux');
  });

  it('CA-11 : shooting sans zone, ne bloque rien', async () => {
    const r = await guichet({ typeEvenementId: type('SHOOTING').id, zoneId: undefined, date: jour(1), heureDebut: '18:00', heureFin: '20:00', nbPersonnes: 5 });
    expect(r.status).toBe(201);
    expect(r.body.zone).toBeNull();
    expect(r.body.occupation).toBeNull();
  });
});

describe('Prix et heures supplémentaires', () => {
  it('CA-03 : dîner de mariage 19h → 01h30 = 2 heures sup (50 000 FCFA) automatiques', async () => {
    const r = await post('/guichet/devis', caisse, pourDevis(demande({ typeEvenementId: type('MARIAGE').id, creneauId: creneau('MARIAGE', 'DINER'), date: jour(5), heureDebut: '19:00', heureFin: '01:30' })));
    expect(r.body.heuresSup).toBe(2);
    expect(r.body.lignes.find((l: any) => l.type === 'HEURE_SUP').montant).toBe(50_000);
  });

  it('CA-04 : anniversaire 18h → 00h30 = 1 heure sup', async () => {
    const r = await post('/guichet/devis', caisse, pourDevis(demande({ date: jour(5), heureFin: '00:30' })));
    expect(r.body.heuresSup).toBe(1);
  });

  it('CA-10 : un changement de prix ne modifie pas les réservations existantes', async () => {
    const vip = cat.formules.find((f: any) => f.code === 'VIP');
    const r = await guichet({ date: jour(6), formuleDecoId: vip.id, nbPersonnes: 10 });
    expect(r.status).toBe(201);
    const totalAvant = r.body.totalFige;
    expect((await request(http).patch(`/api/v1/admin/formules/${vip.id}`).set('authorization', `Bearer ${admin}`).send({ prixParPersonne: 35_000 })).status).toBe(200);
    const apres = await get(`/reservations/${r.body.id}`, caisse);
    expect(apres.body.totalFige).toBe(totalAvant);
    const nouveau = await post('/guichet/devis', caisse, pourDevis(demande({ date: jour(7), formuleDecoId: vip.id, nbPersonnes: 10 })));
    expect(nouveau.body.lignes.find((l: any) => l.type === 'DECORATION').montant).toBe(350_000);
  });

  it('nouveau tarif de location : appliqué aux dates à partir de sa date d’effet seulement', async () => {
    const t = type('SEMINAIRE');
    const dEffet = jour(20);
    expect((await post('/admin/tarifs', admin, { typeEvenementId: t.id, zoneId: zone('JARDIN'), montant: 900_000, unite: 'FORFAIT', valideDu: dEffet })).status).toBe(201);
    const avant = await post('/guichet/devis', caisse, pourDevis(demande({ typeEvenementId: t.id, zoneId: zone('JARDIN'), date: jour(19), heureDebut: '09:00', heureFin: '17:00' })));
    const apres = await post('/guichet/devis', caisse, pourDevis(demande({ typeEvenementId: t.id, zoneId: zone('JARDIN'), date: jour(21), heureDebut: '09:00', heureFin: '17:00' })));
    expect(avant.body.lignes[0].montant).toBe(750_000);
    expect(apres.body.lignes[0].montant).toBe(900_000);
  });
});

describe('Encaissement au guichet', () => {
  it('CA-05 : acompte de 40 % refusé, 50 % accepté', async () => {
    const d = demande({ date: jour(8) });
    const { body: devis } = await post('/guichet/devis', caisse, pourDevis(d));
    const r40 = await post('/guichet/reservations', caisse, { ...d, paiement: { moyen: 'ESPECES', montant: Math.floor(devis.total * 0.4) } });
    expect(r40.status).toBe(400);
    expect(r40.body.message).toContain('Acompte insuffisant');
    const r50 = await post('/guichet/reservations', caisse, { ...d, paiement: { moyen: 'ESPECES', montant: devis.acompteMinimum } });
    expect(r50.status).toBe(201);
    expect(r50.body.statut).toBe('ACOMPTE_VERSE');
    expect(r50.body.soldeRestant).toBe(devis.total - devis.acompteMinimum);
  });

  it('solde à régler 7 jours avant l’événement ; à moins de 7 jours, paiement intégral exigé', async () => {
    const d = demande({ date: jour(24) });
    const { body: devis } = await post('/guichet/devis', caisse, pourDevis(d));
    const r = await post('/guichet/reservations', caisse, { ...d, paiement: { moyen: 'ESPECES', montant: devis.acompteMinimum } });
    expect(r.status).toBe(201);
    const enBase = await prisma.reservation.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(enBase.debut.getTime() - enBase.dateLimiteSolde.getTime()).toBe(7 * 86_400_000);

    const proche = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const dp = demande({ date: proche, zoneId: zone('PISCINE'), nbPersonnes: 50 });
    const { body: devisProche } = await post('/guichet/devis', caisse, pourDevis(dp));
    expect(devisProche.soldeImmediat).toBe(true);
    expect(devisProche.acompteMinimum).toBe(devisProche.total);
    const acompte = await post('/guichet/reservations', caisse, { ...dp, paiement: { moyen: 'ESPECES', montant: Math.ceil(devisProche.total / 2) } });
    expect(acompte.status).toBe(400);
    expect(acompte.body.message).toContain('moins de 7 jours');
  });

  it('solde payé → confirmée ; un trop-perçu est refusé', async () => {
    const r = await guichet({ date: jour(9) });
    const trop = await post(`/reservations/${r.body.id}/encaissements`, caisse, { nature: 'SOLDE', moyen: 'ESPECES', montant: r.body.soldeRestant + 1 });
    expect(trop.status).toBe(400);
    const ok = await post(`/reservations/${r.body.id}/encaissements`, caisse, { nature: 'SOLDE', moyen: 'ORANGE_MONEY', montant: r.body.soldeRestant, referenceExterne: 'OM123', telephonePayeur: '76123456' });
    expect(ok.status).toBe(201);
    expect(ok.body.statut).toBe('CONFIRMEE');
    expect(ok.body.soldeRestant).toBe(0);
  });

  it('mobile money au guichet sans référence de transaction : refusé', async () => {
    const r = await guichet({ date: jour(10) });
    const res = await post(`/reservations/${r.body.id}/encaissements`, caisse, { nature: 'SOLDE', moyen: 'WAVE', montant: 1000 });
    expect(res.status).toBe(400);
  });

  it('Orange Money, Moov Money et Wave au guichet : numéro qui a payé obligatoire, 8 chiffres', async () => {
    const r = await guichet({ date: jour(20) });
    const payer = (moyen: string, telephonePayeur?: string) =>
      post(`/reservations/${r.body.id}/encaissements`, caisse, { nature: 'SOLDE', moyen, montant: 1000, referenceExterne: 'TX1', telephonePayeur });
    for (const moyen of ['ORANGE_MONEY', 'MOOV_MONEY', 'WAVE']) {
      for (const mauvais of [undefined, '', '7612345', '761234567', '76 12 34 56', '7612345a']) {
        const res = await payer(moyen, mauvais);
        expect(res.status).toBe(400);
        expect(JSON.stringify(res.body)).toContain('8 chiffres');
      }
      expect((await payer(moyen, '76123456')).status).toBe(201);
    }
    // Virement : numéro non demandé.
    expect((await payer('VIREMENT')).status).toBe(201);
    const numeros = await prisma.encaissement.findMany({ where: { reservationId: r.body.id, montant: 1000 }, orderBy: { encaisseLe: 'asc' } });
    expect(numeros.map((e) => e.telephonePayeur)).toEqual(['+22376123456', '+22376123456', '+22376123456', null]);
    const recu = await prisma.recu.findFirstOrThrow({ where: { encaissementId: numeros[0].id } });
    expect((await get(`/recus/${recu.numero}/pdf`, caisse)).status).toBe(200);
  });

  it('CA-07 : un client avec 3 annulations est signalé dès la saisie du téléphone', async () => {
    const c = client();
    await prisma.client.create({ data: { telephone: `+223${c.telephone}`, nom: c.nom, prenom: c.prenom, nbAnnulations: 3 } });
    const fiche = await get(`/guichet/clients/${c.telephone}`, caisse);
    expect(fiche.body.client.nom).toBe('Traoré');
    expect(fiche.body.alerte).toContain('3 annulation');
  });

  it('CA-08 : traiteur externe → caution 250 000 FCFA hors total, engagement obligatoire', async () => {
    const prestataires = [{ type: 'TRAITEUR', nom: 'Traiteur Kanté', telephone: '76000000', engagementAccepte: false }];
    expect((await post('/guichet/devis', caisse, pourDevis(demande({ date: jour(11), prestataires })))).status).toBe(400);
    prestataires[0].engagementAccepte = true;
    const devis = await post('/guichet/devis', caisse, pourDevis(demande({ date: jour(11), prestataires })));
    expect(devis.body.caution).toBe(250_000);
    const r = await guichet({ date: jour(11), prestataires });
    expect(r.body.caution.statut).toBe('DUE');
    expect(r.body.totalFige).toBe(devis.body.total);

    const cautionVersee = await post(`/reservations/${r.body.id}/encaissements`, caisse, { nature: 'CAUTION', moyen: 'ESPECES', montant: 250_000 });
    expect(cautionVersee.body.caution.statut).toBe('ENCAISSEE');
    expect(cautionVersee.body.montantPaye).toBe(r.body.montantPaye); // la caution n'est pas un paiement de la prestation

    const sansMotif = await post(`/reservations/${r.body.id}/caution/restitution`, caisse, { montantRetenu: 50_000, moyen: 'ESPECES' });
    expect(sansMotif.status).toBe(400);
    const rest = await post(`/reservations/${r.body.id}/caution/restitution`, caisse, { montantRetenu: 50_000, motif: 'Nappes tachées', moyen: 'ESPECES' });
    expect(rest.body.caution.statut).toBe('RETENUE_PARTIELLE');
    expect(rest.body.encaissements.find((e: any) => e.nature === 'RESTITUTION_CAUTION').montant).toBe(-200_000);
  });

  it('encaisser sans caisse ouverte : refusé', async () => {
    const r = await guichet({ date: jour(12) });
    // L'admin ferme sa caisse puis tente d'encaisser.
    await post('/caisse/session/cloture', admin, { especesComptees: 0 });
    const res = await post(`/reservations/${r.body.id}/encaissements`, admin, { nature: 'SOLDE', moyen: 'ESPECES', montant: 1000 });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Ouvrez votre caisse');
    await post('/caisse/session/ouverture', admin, { fondInitial: 0 });
  });
});

describe('Paiement en ligne', () => {
  async function enLigne(p: Partial<any> = {}) {
    const r = await post('/public/reservations', null, { ...demande(p), mode: 'MOBILE_MONEY' });
    expect(r.status).toBe(201);
    return r.body;
  }

  it('paiement Orange Money confirmé par notification signée → confirmée et facturée', async () => {
    const res = await enLigne({ date: jour(13) });
    expect(res.statut).toBe('EN_COURS_PAIEMENT');
    const t = await post(`/public/paiements/reservations/${res.id}`, null, { operateur: 'ORANGE_MONEY', telephone: '76123456' });
    expect(t.body.statut).toBe('EN_ATTENTE');
    expect(t.body.montant).toBe(res.total);

    // Une notification non signée est refusée.
    const fausse = await post('/public/paiements/notifications/simulator', null, { referenceOperateur: 'x', statut: 'SUCCES', montant: res.total });
    expect(fausse.status).toBe(401);

    const ok = await post(`/public/paiements/transactions/${t.body.id}/simulation`, null, { statut: 'SUCCES' });
    expect(ok.body.statut).toBe('SUCCES');
    const suivi = await get(`/public/reservations/${res.id}`, null);
    expect(suivi.body.statut).toBe('CONFIRMEE');
    expect(suivi.body.soldeRestant).toBe(0);
    // La page publique ne montre pas le numéro qui a payé.
    expect(JSON.stringify(suivi.body)).not.toContain('telephonePayeur');
    expect(suivi.body.facture).toMatch(/^FAC-\d{4}-\d{6}$/);

    // Notification reçue deux fois : traitée une seule fois.
    await post(`/public/paiements/transactions/${t.body.id}/simulation`, null, { statut: 'SUCCES' });
    const encaissements = await prisma.encaissement.count({ where: { reservationId: res.id } });
    expect(encaissements).toBe(1);
    // Le numéro saisi en ligne est repris sur l'encaissement.
    expect((await prisma.encaissement.findFirstOrThrow({ where: { reservationId: res.id } })).telephonePayeur).toBe('+22376123456');
  });

  it('une seconde demande de paiement pendant la première ne crée pas un second débit', async () => {
    const res = await enLigne({ date: jour(14) });
    const a = await post(`/public/paiements/reservations/${res.id}`, null, { operateur: 'WAVE', telephone: '76123456' });
    const b = await post(`/public/paiements/reservations/${res.id}`, null, { operateur: 'WAVE', telephone: '76123456' });
    expect(b.body.id).toBe(a.body.id);
  });

  it('CA-09 : paiement abandonné → créneau libéré après le délai, la réservation est annulée', async () => {
    const date = jour(15);
    const res = await enLigne({ date });
    expect((await guichet({ date })).status).toBe(409); // créneau retenu pendant le paiement
    await prisma.occupation.update({ where: { reservationId: res.id }, data: { expireLe: new Date(Date.now() - 1000) } });
    const libere = await guichet({ date });
    expect(libere.status).toBe(201);
    const apres = await prisma.reservation.findUniqueOrThrow({ where: { id: res.id } });
    expect(apres.statut).toBe('ANNULEE');
  });

  it('virement : retenu 48 h, confirmé à réception par la caissière', async () => {
    const r = await post('/public/reservations', null, { ...demande({ date: jour(16) }), mode: 'VIREMENT' });
    expect(r.body.statut).toBe('ATTENTE_VIREMENT');
    const ok = await post(`/reservations/${r.body.id}/encaissements`, caisse, { nature: 'TOTAL', moyen: 'VIREMENT', montant: r.body.total, referenceExterne: 'VIR-889' });
    expect(ok.status).toBe(201);
    expect(ok.body.statut).toBe('CONFIRMEE');
    expect(ok.body.facture.numero).toBeTruthy();
  });
});

describe('Annulations et tâches automatiques', () => {
  it('CA-06 : solde non payé le jour J → annulation automatique, zone libérée, compteur client +1', async () => {
    const r = await guichet({ date: jour(17) });
    await prisma.reservation.update({ where: { id: r.body.id }, data: { dateLimiteSolde: new Date(Date.now() - 60_000) } });
    const n = await app.get(ReservationsService).annulerSoldesImpayes();
    expect(n).toBeGreaterThanOrEqual(1);
    const apres = await get(`/reservations/${r.body.id}`, caisse);
    expect(apres.body.statut).toBe('ANNULEE');
    expect(apres.body.occupation.statut).toBe('LIBEREE');
    expect(apres.body.client.nbAnnulations).toBe(1);
    // La partie non payée de la facture est annulée par un avoir ; l'acompte reste acquis.
    expect(apres.body.facture.avoirs[0].montant).toBe(r.body.totalFige - r.body.montantPaye);
    expect((await guichet({ date: jour(17) })).status).toBe(201);
  });

  it('annulation manuelle réservée à l’administrateur', async () => {
    const r = await guichet({ date: jour(18) });
    expect((await post(`/admin/reservations/${r.body.id}/annulation`, caisse, { motif: 'Demande client', compterPourClient: true })).status).toBe(403);
    const ok = await post(`/admin/reservations/${r.body.id}/annulation`, admin, { motif: 'Demande client', compterPourClient: true });
    expect(ok.body.statut).toBe('ANNULEE');
  });
});

describe('Facturation et caisse', () => {
  it('export de la liste des réservations en PDF, Excel et Word, avec les filtres', async () => {
    const binaire = (r: any) => r.buffer(true).parse((res: any, cb: any) => { const m: Buffer[] = []; res.on('data', (c: Buffer) => m.push(c)); res.on('end', () => cb(null, Buffer.concat(m))); });
    const pdf = await binaire(get(`/reservations/export.pdf?du=${jour(0)}&au=${jour(30)}`, caisse));
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
    const xlsx = await binaire(get('/reservations/export.xlsx?statut=CONFIRMEE', caisse));
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers['content-disposition']).toContain('.xlsx');
    expect(xlsx.body.subarray(0, 2).toString()).toBe('PK');
    const docx = await binaire(get('/reservations/export.docx', caisse));
    expect(docx.headers['content-type']).toContain('wordprocessingml');
    expect(docx.body.subarray(0, 2).toString()).toBe('PK');
    expect((await get('/reservations/export.doc', caisse)).status).toBe(400);
    expect((await get('/reservations/export.pdf', null)).status).toBe(401);
  });

  it('CA-12 : facture PDF et reçu ticket générés, numéros uniques et séquentiels', async () => {
    const a = await guichet({ date: jour(22) });
    const b = await guichet({ date: jour(23) });
    const na = Number(a.body.facture.numero.slice(-6));
    const nb = Number(b.body.facture.numero.slice(-6));
    expect(nb).toBe(na + 1);
    const pdf = await get(`/factures/${a.body.facture.numero}/pdf`, caisse).buffer(true);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(Buffer.from(pdf.body).subarray(0, 4).toString()).toBe('%PDF');
    const recu = await get(`/recus/${a.body.encaissements[0].recu.numero}/pdf`, caisse).buffer(true);
    expect(recu.status).toBe(200);
  });

  it('clôture de caisse : écart calculé sur les espèces', async () => {
    const session = await get('/caisse/session', caisse);
    const attendu = session.body.especesTheoriques;
    const cloture = await post('/caisse/session/cloture', caisse, { especesComptees: attendu - 5_000, commentaire: 'Billet manquant' });
    expect(cloture.body.statut).toBe('FERMEE');
    expect(cloture.body.ecart).toBe(-5_000);
    await post('/caisse/session/ouverture', caisse, { fondInitial: 0 });
  });
});

describe('Photos', () => {
  it('une photo envoyée est redimensionnée en 3 tailles WebP et servie', async () => {
    const jpeg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#0b3a30' } }).jpeg().toBuffer();
    const r = await request(http)
      .post('/api/v1/admin/medias')
      .set('authorization', `Bearer ${admin}`)
      .field('emplacement', 'ZONE')
      .field('zoneId', zone('SALLE'))
      .field('texteAlt', 'La salle décorée')
      .attach('fichier', jpeg, { filename: 'salle.jpg', contentType: 'image/jpeg' });
    expect(r.status).toBe(201);
    expect(r.body.largeur).toBe(2048);
    expect(r.body.srcset.split(',')).toHaveLength(3);
    const chemin = new URL(r.body.miniature).pathname;
    const fichier = await request(http).get(chemin);
    expect(fichier.status).toBe(200);
    expect(fichier.headers['content-type']).toBe('image/webp');
    const catalogue = await get('/public/catalogue', null);
    expect(catalogue.body.zones.find((z: any) => z.code === 'SALLE').photos).toHaveLength(1);
  });

  it('un faux fichier image est refusé, et une caissière ne peut pas envoyer de photo', async () => {
    const faux = await request(http).post('/api/v1/admin/medias').set('authorization', `Bearer ${admin}`).field('emplacement', 'GALERIE').attach('fichier', Buffer.from('pas une image'), { filename: 'x.jpg', contentType: 'image/jpeg' });
    expect(faux.status).toBe(400);
    const interdit = await request(http).post('/api/v1/admin/medias').set('authorization', `Bearer ${caisse}`).field('emplacement', 'GALERIE');
    expect(interdit.status).toBe(403);
  });
});
