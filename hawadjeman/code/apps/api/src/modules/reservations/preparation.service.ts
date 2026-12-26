import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { Creneau, FormuleDeco, OptionPrestation, TypeEvenement, Zone } from '@prisma/client';
import { Db } from '../../common/prisma.service';
import { Parametres } from '../../common/parametres.service';
import {
  ajouterHeures,
  estDateValide,
  instantLocal,
  minutesDepuisMinuit,
  prochaineOccurrence,
} from '../../common/temps';
import { calculerPrix, ResultatCalcul } from '../tarification/calcul';
import { Conflit, PlanningService } from '../planning/planning.service';
import { DemandeReservationDto } from './dto';

/** Résultat de la préparation : tout ce qu'il faut pour afficher un devis ou créer la réservation. */
export interface DemandePreparee {
  type: TypeEvenement;
  creneau: Creneau | null;
  zone: Zone | null;
  formuleDeco: FormuleDeco | null;
  options: OptionPrestation[];
  debut: Date;
  fin: Date;
  finStandard: Date;
  /** Fin du blocage de la zone = fin réelle + battement (RG-02). */
  finBlocage: Date;
  /** Date limite de paiement du solde : début moins le délai réglable. */
  dateLimiteSolde: Date;
  /** Événement trop proche pour un acompte : la totalité est due tout de suite. */
  soldeImmediat: boolean;
  calcul: ResultatCalcul;
  conflits: Conflit[];
}

/**
 * Transforme une demande (devis, guichet ou en ligne) en réservation chiffrée et vérifiée :
 * catalogue, horaires, capacité, tarif, heures sup, disponibilité.
 */
@Injectable()
export class PreparationService {
  private readonly logger = new Logger(PreparationService.name);

  constructor(private readonly planning: PlanningService) {}

  /** Vérifie la demande étape par étape et calcule son prix. Ne modifie rien en base. */
  async preparer(
    db: Db,
    d: DemandeReservationDto,
    p: Parametres,
    options: { acomptePourcentage: number; maintenant?: Date },
  ): Promise<DemandePreparee> {
    const maintenant = options.maintenant ?? new Date();

    // Catalogue
    const type = await db.typeEvenement.findUnique({ where: { id: d.typeEvenementId }, include: { creneaux: { where: { actif: true } } } });
    if (!type || !type.actif) throw new BadRequestException("Type d'événement inconnu ou indisponible");

    let creneau: Creneau | null = null;
    if (type.creneaux.length) {
      const id = d.creneauId ?? (type.creneaux.length === 1 ? type.creneaux[0].id : undefined);
      creneau = type.creneaux.find((c) => c.id === id) ?? null;
      if (!creneau) {
        throw new BadRequestException(`Choisissez le moment : ${type.creneaux.map((c) => c.libelle).join(', ')}`);
      }
    } else if (d.creneauId) {
      throw new BadRequestException(`Le type « ${type.nom} » n’a pas de sous-type`);
    }

    let zone: Zone | null = null;
    if (type.bloqueZone || type.zoneObligatoire) {
      if (!d.zoneId) throw new BadRequestException('Choisissez une zone (Salle, Jardin, Piscine…)');
      zone = await db.zone.findUnique({ where: { id: d.zoneId } });
      if (!zone || !zone.actif) throw new BadRequestException('Zone inconnue ou indisponible');
      if (d.nbPersonnes > zone.capacite) {
        throw new BadRequestException(`La zone ${zone.nom} accueille au maximum ${zone.capacite} personnes`);
      }
    }

    if (type.libelleLibre && !d.libelleEvenement?.trim()) {
      throw new BadRequestException("Précisez la nature de l'événement");
    }

    const formuleDeco = d.formuleDecoId ? await db.formuleDeco.findUnique({ where: { id: d.formuleDecoId } }) : null;
    if (d.formuleDecoId && (!formuleDeco || !formuleDeco.actif)) throw new BadRequestException('Formule de décoration indisponible');

    const optionIds = [...new Set(d.optionIds ?? [])];
    const optionsChoisies = optionIds.length
      ? await db.optionPrestation.findMany({ where: { id: { in: optionIds }, actif: true }, include: { types: { select: { id: true } } } })
      : [];
    if (optionsChoisies.length !== optionIds.length) throw new BadRequestException('Une option choisie est indisponible');
    for (const o of optionsChoisies) {
      if (!o.types.some((t) => t.id === type.id)) throw new BadRequestException(`L’option « ${o.nom} » n’est pas proposée pour ce type d’événement`);
    }

    // Prestataires externes (RG-52)
    const prestataires = d.prestataires ?? [];
    if (prestataires.some((x) => !x.engagementAccepte)) {
      throw new BadRequestException(
        'Les prestataires externes doivent porter la tenue HAWA DJEMAN et ne faire aucune publicité sans validation : cet engagement doit être accepté',
      );
    }

    // Horaires
    if (!estDateValide(d.date)) throw new BadRequestException('Date invalide');
    if (minutesDepuisMinuit(d.heureDebut) < minutesDepuisMinuit(p.heureOuverture)) {
      throw new BadRequestException(`Aucun événement ne peut commencer avant ${p.heureOuverture}`);
    }
    const debut = instantLocal(d.date, d.heureDebut);
    const fin = prochaineOccurrence(debut, d.heureFin);
    if (debut.getTime() <= maintenant.getTime()) throw new BadRequestException('La date et l’heure de début sont déjà passées');

    const baseStandard = creneau ? instantLocal(d.date, creneau.heureDebut) : instantLocal(d.date, p.heureOuverture);
    const finStandard = prochaineOccurrence(baseStandard, creneau ? creneau.heureFinStandard : p.heureLimiteJour);
    const finBlocage = ajouterHeures(fin, p.battementHeures);
    const dateLimiteSolde = ajouterHeures(debut, -24 * p.delaiSoldeJours);
    const soldeImmediat = dateLimiteSolde.getTime() <= maintenant.getTime();

    // Tarif de location : le plus précis gagne (RG-21 : il sera figé dans la réservation)
    const tarifs = await db.tarif.findMany({
      where: {
        typeEvenementId: type.id,
        valideDu: { lte: new Date(`${d.date}T00:00:00Z`) },
        OR: [{ valideAu: null }, { valideAu: { gte: new Date(`${d.date}T00:00:00Z`) } }],
      },
      orderBy: { valideDu: 'desc' },
    });
    const candidats = tarifs
      .filter((t) => (!t.zoneId || t.zoneId === zone?.id) && (!t.creneauId || t.creneauId === creneau?.id))
      .map((t) => ({ t, score: (t.zoneId ? 2 : 0) + (t.creneauId ? 1 : 0) }))
      .sort((a, b) => b.score - a.score);
    const tarif = candidats[0]?.t;
    if (!tarif) {
      this.logger.error(`Tarif manquant : ${type.nom}, ${zone?.nom ?? 'sans espace'}, le ${d.date}. À compléter dans le catalogue`);
      throw new BadRequestException(`Aucun tarif défini pour ${type.nom}${zone ? ` en ${zone.nom}` : ''} à cette date`);
    }

    const libelleLocation = [
      zone ? `Location ${zone.nom}` : 'Prestation',
      `— ${type.nom}`,
      creneau ? `(${creneau.libelle})` : '',
      type.libelleLibre && d.libelleEvenement ? `: ${d.libelleEvenement.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const calcul = calculerPrix({
      debut,
      fin,
      finStandard,
      nbPersonnes: d.nbPersonnes,
      location: {
        libelle: libelleLocation,
        montant: tarif.montant,
        unite: tarif.unite,
        personnesIncluses: tarif.personnesIncluses,
        prixPersonneSup: tarif.prixPersonneSup,
      },
      formuleDeco: formuleDeco ? { nom: formuleDeco.nom, prixParPersonne: formuleDeco.prixParPersonne } : null,
      options: optionsChoisies.map((o) => ({ nom: o.nom, prix: o.prix, unite: o.unite, surDevis: o.surDevis })),
      prixHeureSup: p.heureSupPrix,
      prestatairesExternes: prestataires.length > 0,
      montantCaution: p.cautionMontant,
      acomptePourcentage: soldeImmediat ? 100 : options.acomptePourcentage,
    });

    const conflits = zone && type.bloqueZone ? await this.planning.conflits(db, zone.id, debut, fin, finBlocage) : [];
    if (!zone && !type.bloqueZone) {
      // Shooting : seules les fermetures du site entier comptent.
      const fermetures = await db.fermeture.findMany({ where: { zoneId: null, debut: { lt: fin }, fin: { gt: debut } } });
      conflits.push(...fermetures.map<Conflit>((f) => ({ type: 'FERMETURE', debut: f.debut, fin: f.fin, libelle: `Fermé : ${f.motif}` })));
    }

    this.logger.debug(`${type.nom}${zone ? ` / ${zone.nom}` : ''} le ${d.date} : ${calcul.total} FCFA, ${calcul.heuresSup} h sup, ${conflits.length} conflit(s)`);
    return { type, creneau, zone, formuleDeco, options: optionsChoisies, debut, fin, finStandard, finBlocage, dateLimiteSolde, soldeImmediat, calcul, conflits };
  }

  /** Refuse la demande (409) si le créneau est pris ou fermé. */
  exigerDisponible(prep: DemandePreparee) {
    if (prep.conflits.length) {
      const c = prep.conflits[0];
      throw new ConflictException({
        message:
          c.type === 'FERMETURE'
            ? c.libelle
            : `${prep.zone?.nom ?? 'La zone'} n’est pas disponible sur cet horaire (battement de nettoyage compris). Choisissez un autre horaire ou une autre zone.`,
        details: prep.conflits,
      });
    }
  }
}

