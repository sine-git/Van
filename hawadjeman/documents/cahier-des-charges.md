# Cahier des charges — Plateforme de réservation HAWA DJEMAN

| | |
|---|---|
| **Projet** | Plateforme de réservation d'espaces événementiels (en ligne + guichet) |
| **Établissement** | HAWA DJEMAN |
| **Version** | 1.0 — brouillon à valider |
| **Date** | 19 décembre 2026 |
| **Sources** | Notes manuscrites (14 photos) + `notes/notes.txt` |

> Les éléments marqués **⚠️ À VALIDER** sont des points ambigus, incomplets ou contradictoires dans les notes d'origine. Ils sont regroupés en section 12. Tant qu'ils ne sont pas tranchés, la règle proposée ici fait foi.

---

## Sommaire

1. Contexte et objectifs
2. Périmètre
3. Acteurs et rôles
4. Référentiels (tout ce qui est configurable)
5. Règles métier
6. Fonctionnalités détaillées
7. Cycle de vie d'une réservation
8. Facturation
9. Modèle de données
10. Exigences non fonctionnelles
11. Conditions générales d'utilisation (texte proposé)
12. Points à valider
13. Découpage en lots
14. Critères d'acceptation

---

## 1. Contexte et objectifs

HAWA DJEMAN loue des espaces (salle, jardin, piscine) pour des événements : séminaires, mariages, anniversaires, after parties, shootings, etc. Aujourd'hui la prise de réservation se fait à la main, ce qui crée des risques : doubles réservations, oublis de suppléments, impayés, absence d'historique client.

**Objectif :** une plateforme unique de réservation, **rapide, fiable et sans double réservation**, utilisable par :

- **le client**, qui réserve et paie en ligne, seul ;
- **la caissière**, qui saisit au guichet une réservation pour un client présent ou au téléphone.

Les deux canaux partagent **le même planning en temps réel** : un créneau pris en ligne disparaît immédiatement au guichet, et inversement.

**Objectifs mesurables :**

| Indicateur | Cible |
|---|---|
| Durée d'une réservation au guichet (client connu) | < 2 minutes |
| Durée d'une réservation en ligne | < 5 minutes |
| Doubles réservations | 0 (garanti par le système) |
| Suppléments oubliés (heures sup, caution) | 0 (calcul automatique) |
| Facture disponible | Immédiatement après validation |

---

## 2. Périmètre

### 2.1 Dans le périmètre (V1)

- Site public de réservation (mobile d'abord).
- Espace guichet pour les caissières.
- Espace administration (paramétrage, tarifs, utilisateurs, rapports).
- Calcul automatique du prix : créneau, options, décoration, heures supplémentaires, caution.
- Paiement en ligne (Orange Money, Moov Money, Wave, virement bancaire) et encaissement au guichet (espèces, mobile money).
- Facturation (numérotation, PDF, impression, envoi).
- Gestion des acomptes, soldes et annulations automatiques.
- Historique client et compteur d'annulations.
- Notifications SMS / WhatsApp / e-mail.

### 2.2 Hors périmètre (V1)

- Application mobile native (le site sera installable en PWA).
- Gestion des stocks traiteur / boissons.
- Comptabilité générale (la plateforme fournit des exports).
- Gestion du personnel et des plannings employés.

---

## 3. Acteurs et rôles

| Rôle | Qui | Ce qu'il peut faire |
|---|---|---|
| **Client** | Grand public | Voir les disponibilités, réserver, payer en ligne en totalité, recevoir sa facture, consulter ses réservations. |
| **Caissière** | Personnel guichet | Créer / modifier une réservation, encaisser (acompte, solde), éditer et imprimer les factures, consulter le planning, rechercher un client par téléphone. Ne peut pas modifier les tarifs. |
| **Gérant / Administrateur** | Direction | Tout ce que fait la caissière + paramétrage (zones, types d'événements, créneaux, tarifs, options, caution, CGU), gestion des comptes, annulation manuelle, remboursements, rapports. |

Chaque action sensible (encaissement, annulation, remise, modification de prix) est **tracée** : qui, quand, avant/après.

---

## 4. Référentiels (tout ce qui est configurable)

Toutes les valeurs ci-dessous sont **modifiables par l'administrateur sans intervention technique**. Les valeurs indiquées sont les valeurs initiales issues des notes.

### 4.1 Zones

| Code | Zone | Remarque |
|---|---|---|
| Z1 | Salle | |
| Z2 | Jardin | |
| Z3 | Piscine | |

Pour chaque zone : nom, description, photos, capacité maximale (⚠️ à fournir), actif / inactif, tarif de location (⚠️ à fournir).

### 4.2 Types d'événements

| # | Type | Sous-types / créneaux | Zone obligatoire | Champs spécifiques |
|---|---|---|---|---|
| 1 | **Séminaire** | — | Oui | Nombre de places, projecteur, 2 options supplémentaires |
| 2 | **Mariage** | Déjeuner, Dîner, Cocktail | Oui | Choix du sous-type |
| 3 | **Anniversaire** | — | Oui | — |
| 4 | **After Party** | — | Oui | — |
| 5 | **Autre** | — | Oui | Libellé libre de l'événement |
| 6 | **Shooting** | — | **Non** (le lieu n'est pas spécifié) | — |

Champs communs à **tous** les types : date, heure de début, heure de fin, heures supplémentaires (calculées), nombre de personnes, décoration (oui/non + formule), service traiteur (oui/non), prestataires externes (oui/non).

### 4.3 Créneaux standards

| Événement | Début | Fin standard |
|---|---|---|
| Ouverture générale | 09h00 | — |
| Mariage — Déjeuner | 09h00 | 15h00 |
| Mariage — Dîner | 19h00 | 00h00 |
| Mariage — Cocktail | ⚠️ à définir | ⚠️ à définir |
| After Party | 20h00 | 00h00 |
| Séminaire, Anniversaire, Autre, Shooting | libre (≥ 09h00) | 23h59 |

### 4.4 Formules de décoration

| Formule | Prix initial | Unité |
|---|---|---|
| Déco de base | 20 000 FCFA | par personne |
| Déco VIP | 20 000 FCFA ⚠️ | par personne |
| Déco sur mesure | 40 000 FCFA | par personne |

Valables pour tous les sous-types du mariage (déjeuner, dîner, cocktail) et pour l'anniversaire, l'after party et « Autre ».

### 4.5 Autres paramètres

| Paramètre | Valeur initiale |
|---|---|
| Prix de l'heure supplémentaire | 25 000 FCFA / heure |
| Battement obligatoire entre deux événements sur une même zone | 3 heures |
| Heure limite d'une journée | 23h59 |
| Caution prestataires externes | 250 000 FCFA |
| Acompte minimum (paiement au guichet) | 50 % |
| Paiement en ligne | 100 % |
| Devise | Franc CFA (FCFA) |
| Options séminaire | Projecteur + 2 options (⚠️ à nommer) |

---

## 5. Règles métier

Chaque règle porte un identifiant pour pouvoir être citée dans le développement et les tests.

### 5.1 Disponibilité et planning

- **RG-01 — Aucune double réservation.** Une zone ne peut porter qu'une seule réservation active sur une plage horaire donnée. La vérification est faite **au moment de la validation**, côté serveur, de manière atomique (deux personnes qui valident le même créneau à la même seconde : une seule réussit).
- **RG-02 — Battement de 3 heures.** Entre la fin d'un événement (heures sup comprises) et le début du suivant sur la **même zone**, il faut au moins 3 heures (nettoyage, remise en place). Le système refuse toute réservation qui ne respecte pas ce battement.
  *Exemple :* un déjeuner de mariage 09h–15h en Salle bloque la Salle jusqu'à 18h ; un dîner à 19h est possible.
- **RG-03 — Zones indépendantes.** Des événements peuvent avoir lieu en même temps sur des zones différentes.
- **RG-04 — Shooting sans zone.** Un shooting ne bloque aucune zone. ⚠️ À valider : un shooting peut-il avoir lieu pendant qu'un autre événement occupe le site ?
- **RG-05 — Ouverture.** Aucun événement ne commence avant 09h00.
- **RG-06 — Blocage temporaire en ligne.** Quand un client en ligne arrive à l'étape de paiement, le créneau est **réservé pour lui pendant 15 minutes** (paramétrable). Sans paiement confirmé dans ce délai, le créneau est libéré automatiquement.

### 5.2 Heures supplémentaires

- **RG-10 —** Toute heure au-delà de la **fin standard** du créneau (section 4.3) est facturée au prix de l'heure supplémentaire (25 000 FCFA, configurable).
- **RG-11 — Limite de la journée.** Pour les événements sans fin standard fixe, la fin standard est 23h59 : tout dépassement après 23h59 déclenche **automatiquement** les heures supplémentaires.
- **RG-12 — Arrondi.** Toute heure entamée est due (ex. fin à 00h30 = 1 heure sup). ⚠️ À valider (alternative : facturation par demi-heure).
- **RG-13 —** Les heures sup sont calculées **automatiquement** dès la saisie de l'heure de fin et affichées en ligne séparée sur le devis et la facture. La caissière ne peut pas les supprimer ; seul l'administrateur peut accorder une remise, tracée.
- **RG-14 —** Les heures sup prolongent l'occupation de la zone : le battement de 3 h (RG-02) se calcule à partir de la fin réelle.

### 5.3 Prix

- **RG-20 — Calcul du total :**
  `Total = Location (zone × créneau) + Décoration (prix/pers × nb personnes) + Options + Traiteur + Heures sup`
  La **caution** est affichée et encaissée à part : elle ne fait pas partie du chiffre d'affaires.
- **RG-21 —** Le prix est **figé** au moment de la validation. Un changement de tarif ultérieur ne modifie pas les réservations existantes.
- **RG-22 —** Le nombre de personnes est **obligatoire** dès qu'une décoration est choisie (prix par personne) et ne peut pas dépasser la capacité de la zone.

### 5.4 Paiement et encaissement

| Cas | Canal | Règle |
|---|---|---|
| **Cas 1 — Paiement partiel** | Guichet uniquement | Acompte d'**au moins 50 %** du total pour bloquer la date. Le **solde doit être réglé au plus tard le jour J**. |
| **Cas 2 — Paiement total** | Guichet | La réservation est **validée** immédiatement. |
| **Cas 3 — Paiement en ligne** | Site | **Toujours 100 %**. Moyens : Orange Money, Moov Money, Wave, virement bancaire. |

- **RG-30 — Annulation automatique pour solde impayé.** Si une réservation en paiement partiel n'est pas soldée **le jour J** (à l'heure de début de l'événement ⚠️ à valider : ou la veille à 18h ?), elle est **annulée automatiquement** et la zone est libérée.
  Rappels automatiques au client : J-7, J-3, J-1.
- **RG-31 — Sort de l'acompte en cas d'annulation.** ⚠️ À valider : acompte conservé en totalité, en partie, ou remboursé ? Par défaut proposé : **acompte non remboursable**.
- **RG-32 — Virement bancaire.** Un virement n'est pas instantané : la réservation passe en statut « En attente de virement », le créneau est bloqué **48 h** (paramétrable). La caissière ou l'administrateur confirme la réception ; sinon le créneau est libéré.
- **RG-33 — Mobile money.** La réservation n'est validée qu'après **confirmation du paiement par l'opérateur** (notification serveur), jamais sur simple déclaration du client.
- **RG-34 — Reçu.** Chaque encaissement (acompte, solde, caution) génère un reçu numéroté.

### 5.5 Historique et fiabilité du client

- **RG-40 — Identification par téléphone.** Le numéro de téléphone est l'identifiant unique du client. Quand la caissière le saisit, la fiche client se remplit automatiquement (nom, prénom).
- **RG-41 — Compteur d'annulations.** À la saisie du numéro, le système **affiche immédiatement le nombre d'annulations** passées de ce client (et le nombre de réservations honorées). Au-delà de 2 annulations (paramétrable), un **avertissement visible** s'affiche. La décision reste à la caissière ; l'administrateur peut exiger un paiement à 100 % pour ces clients (option).

### 5.6 Prestataires externes et caution

- **RG-50 — Caution de 250 000 FCFA.** Si le client fait venir un **traiteur** ou un **décorateur d'un autre établissement**, une caution de 250 000 FCFA (configurable) est exigée pour garantir les frais de nettoyage et d'entretien.
- **RG-51 — Restitution.** ⚠️ À valider. Proposé : caution restituée après état des lieux, déduction faite des frais constatés, dans un délai de 7 jours ; la caissière saisit le montant retenu et le motif.
- **RG-52 — Engagement prestataire.** Le client doit cocher l'engagement suivant : les prestataires externes **portent la tenue HAWA DJEMAN** et **ne font aucune publicité** pour un autre établissement sans validation écrite de HAWA DJEMAN. Ils viennent rendre un service, pas se promouvoir.
- **RG-53 —** Le nom et le téléphone de chaque prestataire externe sont saisis (contrôle à l'entrée le jour J).

### 5.7 Droit à l'image

- **RG-60 —** À chaque réservation, le client répond (oui / non) à la question : « Autorisez-vous HAWA DJEMAN à filmer / photographier l'événement et à utiliser ces images pour sa communication ? ».
- **RG-61 —** Le texte précise que les images ne seront **jamais utilisées à des fins malveillantes** ni cédées à des tiers.
- **RG-62 —** La réponse figure sur la facture et sur la fiche de réservation. Un refus est respecté et visible par l'équipe le jour J.

---

## 6. Fonctionnalités détaillées

### 6.1 Parcours client en ligne

1. **Accueil** : présentation des zones (photos), types d'événements, bouton « Réserver ».
2. **Choix** : type d'événement → sous-type (si mariage) → date → zone (sauf shooting).
3. **Disponibilités** : calendrier qui montre en vert / rouge les créneaux libres pour la zone ; impossible de choisir un créneau indisponible.
4. **Détails** : heure de début, heure de fin (heures sup calculées en direct), nombre de personnes, décoration, traiteur, options, prestataires externes.
5. **Récapitulatif chiffré** : détail ligne par ligne, total, caution éventuelle.
6. **Coordonnées** : nom, prénom, téléphone (obligatoires), e-mail (facultatif).
7. **Consentements** : droit à l'image, engagement prestataires (si concerné), acceptation des CGU (obligatoire).
8. **Paiement 100 %** : Orange Money / Moov Money / Wave / virement. Créneau bloqué 15 min.
9. **Confirmation** : numéro de réservation, facture PDF, envoi par SMS / WhatsApp / e-mail.
10. **Mes réservations** : accès par numéro de téléphone + code reçu par SMS (pas de mot de passe à retenir).

### 6.2 Parcours caissière (guichet)

L'écran guichet est conçu pour la **vitesse** : une seule page, utilisable au clavier, sans aller-retour.

1. **Saisie du téléphone** → fiche client préremplie + compteur d'annulations (RG-41).
2. **Type, sous-type, date, zone, horaires** → disponibilité vérifiée en direct.
3. **Options** (cases à cocher) : décoration + formule, traiteur, projecteur, options supplémentaires, prestataires externes.
4. **Total calculé** en direct, avec heures sup et caution.
5. **Consentements** : droit à l'image, engagement prestataires, CGU (lus au client ou signés sur la facture imprimée).
6. **Encaissement** : montant reçu, moyen (espèces, Orange Money, Moov Money, Wave, virement), contrôle ≥ 50 %.
7. **Validation** → facture et reçu imprimables immédiatement, envoi SMS / WhatsApp au client.

Autres écrans guichet :

- **Planning** : vue jour / semaine / mois par zone, code couleur par statut.
- **Encaisser un solde** : recherche par téléphone ou n° de facture → saisie du solde → reçu.
- **Soldes à percevoir** : liste des réservations partiellement payées, triées par date d'événement (les J-0 et J-1 en rouge).
- **Caution** : encaissement et restitution (montant retenu + motif).
- **Clôture de caisse** : total encaissé du jour par moyen de paiement et par caissière.

### 6.3 Administration

- Gestion des zones, types d'événements, créneaux, formules de déco, options, tarifs, caution, heure sup, battement, acompte minimum.
- Gestion des comptes caissières (création, désactivation, réinitialisation du mot de passe).
- Fermetures exceptionnelles (jour ou zone bloqués : travaux, fête privée…).
- Annulation manuelle, remboursement, remise (avec motif obligatoire).
- Édition des CGU et du texte du droit à l'image.
- Journal d'audit.

### 6.4 Tableau de bord et rapports

- Chiffre d'affaires par période, par zone, par type d'événement, par canal (en ligne / guichet).
- Taux d'occupation des zones.
- Encaissements par moyen de paiement et par caissière.
- Soldes restant dus, cautions en cours.
- Nombre d'annulations et clients à risque.
- Export Excel / CSV.

### 6.5 Notifications

| Événement | Destinataire | Canal |
|---|---|---|
| Réservation confirmée | Client | SMS + WhatsApp (+ e-mail si renseigné) |
| Rappel de solde J-7, J-3, J-1 | Client | SMS / WhatsApp |
| Annulation automatique | Client + gérant | SMS / WhatsApp |
| Virement en attente | Caissière / gérant | Notification dans l'espace guichet |
| Rappel événement J-1 | Client | SMS / WhatsApp |
| Nouvelle réservation en ligne | Gérant | Notification + e-mail |

---

## 7. Cycle de vie d'une réservation

| Statut | Signification | Bloque la zone ? |
|---|---|---|
| **En cours de paiement** | Client en ligne à l'étape de paiement (15 min max) | Oui, temporairement |
| **En attente de virement** | Virement déclaré, non encore reçu (48 h max) | Oui, temporairement |
| **Acompte versé** | ≥ 50 % payé au guichet, solde dû | Oui |
| **Confirmée** | Payée à 100 % | Oui |
| **Terminée** | Événement passé | — |
| **Annulée** | Par le client, le gérant, ou automatiquement (solde impayé, délai dépassé) | Non |

Transitions :

```
En cours de paiement ──paiement OK──▶ Confirmée
        │ 15 min sans paiement
        ▼
     (libérée, pas de réservation créée)

En attente de virement ──virement reçu──▶ Confirmée
        │ 48 h
        ▼
     Annulée

Acompte versé ──solde payé──▶ Confirmée ──date passée──▶ Terminée
      │ solde non payé à J (RG-30)
      ▼
   Annulée (+1 au compteur d'annulations du client)
```

---

## 8. Facturation

### 8.1 Contenu de la facture

**En-tête :** logo, nom et coordonnées de HAWA DJEMAN.

**Informations de la facture :**
- Numéro de facture (unique, séquentiel, non modifiable — format proposé `HD-2026-000123`)
- Date d'émission
- Date de réservation (jour où la réservation a été faite)
- Date de l'événement
- Heure de début, heure de fin

**Informations client :** nom, prénom, téléphone.

**Détail :** type et sous-type d'événement, zone, nombre de personnes, puis une ligne par élément facturé (location, décoration, options, traiteur, heures sup), total.

**Paiements :** montants déjà versés (date, moyen), reste à payer, date limite du solde.

**Caution** (si applicable) : montant, statut (encaissée / restituée).

**Mentions :** réponse au droit à l'image, engagement prestataires externes, **conditions générales d'utilisation en bas de la facture**, zone de signature client (version imprimée).

### 8.2 Règles

- Une facture validée **n'est jamais modifiée ni supprimée** ; toute correction passe par un avoir ou une annulation tracée.
- PDF téléchargeable, imprimable (A4 et ticket 80 mm pour le reçu), envoyable par WhatsApp / e-mail.

---

## 9. Modèle de données (conceptuel)

| Entité | Champs principaux |
|---|---|
| **Client** | id, nom, prénom, téléphone (unique), e-mail, nb réservations, nb annulations, date de création |
| **Zone** | id, nom, description, capacité, photos, tarif, actif |
| **TypeÉvénement** | id, nom, zone obligatoire (oui/non), champs spécifiques |
| **Créneau** | id, type, sous-type, heure début, heure fin standard |
| **FormuleDéco** | id, nom, prix par personne, actif |
| **Option** | id, nom, prix, types d'événements concernés |
| **Réservation** | id, client, type, sous-type, zone, date, heure début, heure fin, heures sup, nb personnes, formule déco, traiteur, prestataires externes, droit à l'image, CGU acceptées (date/version), canal (en ligne / guichet), créée par, statut, total figé, date limite du solde |
| **LigneRéservation** | réservation, libellé, quantité, prix unitaire, montant |
| **Prestataire externe** | réservation, type (traiteur / décorateur), nom, téléphone |
| **Paiement** | id, réservation, montant, moyen, référence opérateur, statut, encaissé par, date |
| **Caution** | réservation, montant, encaissée le, restituée le, montant retenu, motif |
| **Facture** | numéro, réservation, date d'émission, PDF |
| **Utilisateur** | id, nom, rôle, identifiant, actif |
| **Paramètre** | clé, valeur (heure sup, battement, caution, acompte…) |
| **JournalAudit** | utilisateur, action, objet, avant, après, date |

---

## 10. Exigences non fonctionnelles

### 10.1 Performance et efficacité

- Pages affichées en moins de 2 secondes sur une connexion 3G.
- Vérification de disponibilité en moins de 500 ms.
- Interface pensée **mobile d'abord** pour le client, **écran + clavier** pour le guichet.

### 10.2 Fiabilité

- Anti double-réservation garanti au niveau de la base de données (RG-01), pas seulement à l'écran.
- Confirmation des paiements mobile money par notification serveur de l'opérateur, avec vérification de signature.
- Sauvegardes quotidiennes, conservées 30 jours.
- Disponibilité visée : 99,5 %.

### 10.3 Sécurité

- Comptes personnels pour chaque caissière (pas de compte partagé), mot de passe robuste.
- Droits par rôle (section 3).
- HTTPS obligatoire.
- Journal d'audit non modifiable.
- Données personnelles limitées au nécessaire (nom, prénom, téléphone, e-mail facultatif).

### 10.4 Localisation

- Langue : français.
- Devise : FCFA, sans décimales, séparateur de milliers (`250 000 FCFA`).
- Fuseau horaire : Africa/Bamako (GMT) ⚠️ à confirmer.
- Format téléphone : indicatif pays + 8 chiffres, validé à la saisie.

### 10.5 Mode dégradé

- Si la connexion internet du guichet tombe, la caissière doit pouvoir **consulter le planning du jour** (mis en cache). La création de réservation reste bloquée hors ligne pour garantir l'absence de double réservation.

---

## 11. Conditions générales d'utilisation (texte proposé)

> Texte de travail, à faire relire par la direction (et idéalement un juriste). Il est imprimé en bas de chaque facture et doit être accepté avant toute réservation.

1. **Réservation.** Toute réservation est nominative. Elle est ferme dès le versement d'un acompte d'au moins 50 % au guichet, ou du paiement intégral en ligne.
2. **Solde.** Le solde doit être réglé au plus tard le jour de l'événement. À défaut, la réservation est annulée automatiquement et la date est remise à disposition.
3. **Annulation.** En cas d'annulation par le client, l'acompte versé reste acquis à HAWA DJEMAN, sauf accord écrit de la direction.
4. **Horaires.** Les horaires réservés doivent être respectés. Tout dépassement de l'heure de fin prévue, et toute heure au-delà de 23h59, donne lieu à la facturation d'heures supplémentaires au tarif en vigueur (25 000 FCFA par heure entamée à ce jour).
5. **Prestataires externes.** Le recours à un traiteur ou à un décorateur extérieur à HAWA DJEMAN entraîne le versement d'une caution de 250 000 FCFA, destinée à couvrir les frais de nettoyage et d'entretien. Elle est restituée après état des lieux, déduction faite des frais constatés.
6. **Tenue et publicité.** Les prestataires extérieurs portent obligatoirement la tenue HAWA DJEMAN. Aucune publicité, banderole, carte ou signalétique d'un autre établissement n'est autorisée sans validation préalable et écrite de HAWA DJEMAN.
7. **Capacité.** Le nombre de personnes déclaré ne peut pas dépasser la capacité de la zone réservée.
8. **Dégradations.** Le client est responsable des dégradations causées par ses invités et ses prestataires.
9. **Droit à l'image.** Si le client l'a autorisé, HAWA DJEMAN peut filmer ou photographier l'événement et utiliser ces images pour sa propre communication. Les images ne seront jamais utilisées à des fins malveillantes ni cédées à des tiers. Le client peut retirer son autorisation à tout moment par simple demande.
10. **Données personnelles.** Les données collectées (nom, prénom, téléphone, e-mail) servent uniquement à la gestion des réservations et ne sont pas transmises à des tiers.

---

## 12. Points à valider

Les notes laissent ces points ouverts ou se contredisent. Une décision est nécessaire avant le développement des lots concernés.

| # | Sujet | Constat dans les notes | Proposition |
|---|---|---|---|
| 1 | **Prix Déco VIP** | Déco VIP = 20 000 F/pers, **même prix que la Déco de base**. 1 500 000 barré à côté de la déco de base. | Probable erreur : confirmer le prix VIP (ex. 30 000 F). Configurable de toute façon. |
| 2 | **Prix de location des zones** | Aucun tarif de location de la salle / jardin / piscine n'est indiqué. | Fournir un tarif par zone et par créneau (ou par heure). |
| 3 | **Prix du traiteur et des options** | Traiteur et projecteur en case à cocher, sans prix. Les « deux options supplémentaires » du séminaire ne sont pas nommées. | Fournir la liste et les prix, ou traiteur « sur devis ». |
| 4 | **Horaires du cocktail** | Le mariage a trois sous-types (déjeuner, dîner, cocktail) mais seuls déjeuner et dîner ont des horaires. | Fournir les horaires du cocktail. |
| 5 | **After Party : sous-type du mariage ou événement à part ?** | `notes.txt` le met dans le mariage (20h–00h) ; les photos en font l'événement n°4. | Traité comme un **type à part** (20h–00h) ; un mariage peut l'ajouter comme 2ᵉ réservation. |
| 6 | **Dîner 19h–00h et After Party 20h–00h** | Les deux se chevauchent : impossibles sur la même zone. | Normal si zones différentes. Confirmer. |
| 7 | **00h00 vs 23h59** | Dîner et after party finissent à 00h, mais la limite d'une journée est 23h59. | Les créneaux qui finissent à 00h sont considérés comme normaux ; les heures sup commencent après 00h pour eux, après 23h59 pour les autres. Confirmer. |
| 8 | **Arrondi des heures sup** | Non précisé. | Toute heure entamée est due. |
| 9 | **Moment de l'annulation auto** | « Le jour J est arrivé ». | Annulation à l'heure de début, ou la veille à 18 h pour libérer la date à temps ? |
| 10 | **Acompte en cas d'annulation** | Non précisé. | Acompte non remboursable par défaut. |
| 11 | **Caution restituable ?** | « Garantir les frais de nettoyage ». | Restituée après état des lieux, moins les frais. |
| 12 | **Shooting sans lieu** | « On ne spécifie pas le lieu ». | Le shooting ne bloque aucune zone. Peut-il avoir lieu pendant un autre événement ? |
| 13 | **Nombre de personnes** | Demandé seulement pour le séminaire, alors que la déco est facturée par personne pour les autres. | Obligatoire pour tous les types. |
| 14 | **Capacité des zones** | Non indiquée. | Fournir la capacité de chaque zone. |
| 15 | **Pays / fuseau / opérateurs** | Orange Money, Moov, Wave → Mali supposé. | Confirmer le pays et les comptes marchands disponibles. |
| 16 | **Réservations sur plusieurs zones** | Non précisé (ex. cérémonie au jardin + dîner en salle). | Une réservation = une zone ; un « dossier » peut regrouper plusieurs réservations d'un même client. |

---

## 13. Découpage en lots

| Lot | Contenu | Livrable |
|---|---|---|
| **Lot 1 — Socle** | Comptes et rôles, référentiels (zones, types, créneaux, tarifs, paramètres), modèle de données, anti double-réservation | Administration fonctionnelle |
| **Lot 2 — Guichet** | Écran de réservation caissière, fiche client par téléphone, compteur d'annulations, calcul des prix, heures sup, caution, encaissement espèces / mobile money, facture PDF + reçu | La caissière peut travailler sans papier |
| **Lot 3 — Planning et soldes** | Planning par zone, soldes à percevoir, rappels, annulation automatique, clôture de caisse | Pilotage quotidien |
| **Lot 4 — Réservation en ligne** | Site public, parcours client, blocage 15 min, paiement Orange Money / Moov / Wave, virement, confirmation | Le client réserve seul |
| **Lot 5 — Rapports et notifications** | Tableau de bord, exports, SMS / WhatsApp / e-mail | Suivi de l'activité |

Le guichet passe avant le site public : il apporte de la valeur immédiatement et valide les règles métier sur le terrain avant l'ouverture au public.

---

## 14. Critères d'acceptation

| # | Scénario | Résultat attendu |
|---|---|---|
| CA-01 | Deux personnes valident le même créneau sur la même zone au même moment | Une seule réservation est créée ; l'autre reçoit « créneau indisponible » |
| CA-02 | Réserver la Salle à 17h alors qu'un déjeuner s'y termine à 15h | Refus (battement de 3 h) ; 18h est accepté |
| CA-03 | Dîner de mariage 19h → 01h30 | 2 heures sup ajoutées automatiquement (50 000 FCFA) |
| CA-04 | Anniversaire 18h → 00h30 | 1 heure sup ajoutée automatiquement |
| CA-05 | Acompte de 40 % au guichet | Validation refusée (minimum 50 %) |
| CA-06 | Réservation avec acompte non soldée à J | Annulation automatique, zone libérée, compteur d'annulations du client +1 |
| CA-07 | La caissière saisit le téléphone d'un client ayant 3 annulations | Fiche préremplie + avertissement « 3 annulations » visible |
| CA-08 | Client qui coche « traiteur externe » | Caution 250 000 FCFA ajoutée et engagement prestataire obligatoire |
| CA-09 | Paiement en ligne Orange Money abandonné | Créneau libéré après 15 min, aucune réservation créée |
| CA-10 | Le gérant change le prix de la Déco VIP | Les nouvelles réservations prennent le nouveau prix ; les anciennes ne changent pas |
| CA-11 | Shooting réservé | Aucune zone demandée ni bloquée |
| CA-12 | Facture émise | Numéro unique, dates, heures, client, détail, paiements, droit à l'image et CGU présents |
