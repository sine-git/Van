-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CAISSIERE', 'ADMIN');

-- CreateEnum
CREATE TYPE "UniteTarif" AS ENUM ('FORFAIT', 'HEURE', 'PAR_PERSONNE');

-- CreateEnum
CREATE TYPE "Canal" AS ENUM ('EN_LIGNE', 'GUICHET');

-- CreateEnum
CREATE TYPE "StatutReservation" AS ENUM ('EN_COURS_PAIEMENT', 'ATTENTE_VIREMENT', 'ACOMPTE_VERSE', 'CONFIRMEE', 'TERMINEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutOccupation" AS ENUM ('BLOCAGE_TEMPORAIRE', 'FERME', 'LIBEREE');

-- CreateEnum
CREATE TYPE "TypeLigne" AS ENUM ('LOCATION', 'DECORATION', 'OPTION', 'HEURE_SUP', 'REMISE');

-- CreateEnum
CREATE TYPE "TypePrestataire" AS ENUM ('TRAITEUR', 'DECORATEUR');

-- CreateEnum
CREATE TYPE "StatutCaution" AS ENUM ('DUE', 'ENCAISSEE', 'RESTITUEE', 'RETENUE_PARTIELLE', 'RETENUE_TOTALE');

-- CreateEnum
CREATE TYPE "StatutSession" AS ENUM ('OUVERTE', 'FERMEE', 'FERMEE_AUTO');

-- CreateEnum
CREATE TYPE "NatureEncaissement" AS ENUM ('ACOMPTE', 'SOLDE', 'TOTAL', 'CAUTION', 'RESTITUTION_CAUTION', 'REMBOURSEMENT');

-- CreateEnum
CREATE TYPE "MoyenPaiement" AS ENUM ('ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE', 'VIREMENT');

-- CreateEnum
CREATE TYPE "StatutTransaction" AS ENUM ('INITIEE', 'EN_ATTENTE', 'SUCCES', 'ECHEC', 'EXPIREE');

-- CreateEnum
CREATE TYPE "StatutFacture" AS ENUM ('EMISE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "TypeRecu" AS ENUM ('ENCAISSEMENT', 'CAUTION', 'RESTITUTION', 'REMBOURSEMENT');

-- CreateEnum
CREATE TYPE "CanalNotification" AS ENUM ('SMS', 'WHATSAPP', 'EMAIL');

-- CreateEnum
CREATE TYPE "StatutNotification" AS ENUM ('PREVUE', 'ENVOYEE', 'ECHEC', 'ANNULEE');

-- CreateEnum
CREATE TYPE "TypeMedia" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "EmplacementMedia" AS ENUM ('HERO', 'ZONE', 'TYPE_EVENEMENT', 'GALERIE');

-- CreateTable
CREATE TABLE "zone" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "capacite" INTEGER NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "type_evenement" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "zoneObligatoire" BOOLEAN NOT NULL DEFAULT true,
    "bloqueZone" BOOLEAN NOT NULL DEFAULT true,
    "libelleLibre" BOOLEAN NOT NULL DEFAULT false,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "type_evenement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creneau" (
    "id" UUID NOT NULL,
    "typeEvenementId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "heureDebut" TEXT NOT NULL,
    "heureFinStandard" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "creneau_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarif" (
    "id" UUID NOT NULL,
    "typeEvenementId" UUID NOT NULL,
    "zoneId" UUID,
    "creneauId" UUID,
    "montant" INTEGER NOT NULL,
    "unite" "UniteTarif" NOT NULL DEFAULT 'FORFAIT',
    "valideDu" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valideAu" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tarif_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formule_deco" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "prixParPersonne" INTEGER NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "formule_deco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "option_prestation" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "prix" INTEGER NOT NULL,
    "unite" "UniteTarif" NOT NULL DEFAULT 'FORFAIT',
    "surDevis" BOOLEAN NOT NULL DEFAULT false,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "option_prestation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametre" (
    "cle" TEXT NOT NULL,
    "valeur" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "parametre_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "fermeture" (
    "id" UUID NOT NULL,
    "zoneId" UUID,
    "debut" TIMESTAMPTZ(3) NOT NULL,
    "fin" TIMESTAMPTZ(3) NOT NULL,
    "motif" TEXT NOT NULL,

    CONSTRAINT "fermeture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conditions_generales" (
    "version" INTEGER NOT NULL,
    "texte" TEXT NOT NULL,
    "texteDroitImage" TEXT NOT NULL,
    "dateEffet" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conditions_generales_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "client" (
    "id" UUID NOT NULL,
    "telephone" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT,
    "nbReservations" INTEGER NOT NULL DEFAULT 0,
    "nbAnnulations" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "clientId" UUID NOT NULL,
    "typeEvenementId" UUID NOT NULL,
    "creneauId" UUID,
    "zoneId" UUID,
    "formuleDecoId" UUID,
    "libelleEvenement" TEXT,
    "debut" TIMESTAMPTZ(3) NOT NULL,
    "finPrevue" TIMESTAMPTZ(3) NOT NULL,
    "finStandard" TIMESTAMPTZ(3) NOT NULL,
    "heuresSup" INTEGER NOT NULL DEFAULT 0,
    "nbPersonnes" INTEGER NOT NULL,
    "droitImage" BOOLEAN NOT NULL,
    "cguVersion" INTEGER NOT NULL,
    "cguAccepteesLe" TIMESTAMPTZ(3) NOT NULL,
    "canal" "Canal" NOT NULL,
    "statut" "StatutReservation" NOT NULL,
    "totalFige" INTEGER NOT NULL,
    "acompteMinimum" INTEGER NOT NULL,
    "dateLimiteSolde" TIMESTAMPTZ(3) NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "motifAnnulation" TEXT,
    "annuleeLe" TIMESTAMPTZ(3),
    "creeParId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ligne_reservation" (
    "id" UUID NOT NULL,
    "reservationId" UUID NOT NULL,
    "type" "TypeLigne" NOT NULL,
    "libelle" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "prixUnitaire" INTEGER NOT NULL,
    "montant" INTEGER NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ligne_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "occupation" (
    "id" UUID NOT NULL,
    "reservationId" UUID NOT NULL,
    "zoneId" UUID NOT NULL,
    "debut" TIMESTAMPTZ(3) NOT NULL,
    "finBlocage" TIMESTAMPTZ(3) NOT NULL,
    "statut" "StatutOccupation" NOT NULL,
    "expireLe" TIMESTAMPTZ(3),

    CONSTRAINT "occupation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prestataire_externe" (
    "id" UUID NOT NULL,
    "reservationId" UUID NOT NULL,
    "type" "TypePrestataire" NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "engagementAccepte" BOOLEAN NOT NULL,

    CONSTRAINT "prestataire_externe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "caution" (
    "id" UUID NOT NULL,
    "reservationId" UUID NOT NULL,
    "montant" INTEGER NOT NULL,
    "statut" "StatutCaution" NOT NULL DEFAULT 'DUE',
    "montantRetenu" INTEGER NOT NULL DEFAULT 0,
    "motifRetenue" TEXT,
    "encaisseeLe" TIMESTAMPTZ(3),
    "clotureeLe" TIMESTAMPTZ(3),

    CONSTRAINT "caution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_caisse" (
    "id" UUID NOT NULL,
    "caissiereId" UUID NOT NULL,
    "ouverteLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fermeeLe" TIMESTAMPTZ(3),
    "statut" "StatutSession" NOT NULL DEFAULT 'OUVERTE',
    "fondInitial" INTEGER NOT NULL DEFAULT 0,
    "especesComptees" INTEGER,
    "especesTheoriques" INTEGER,
    "ecart" INTEGER,
    "commentaire" TEXT,

    CONSTRAINT "session_caisse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encaissement" (
    "id" UUID NOT NULL,
    "reservationId" UUID NOT NULL,
    "sessionId" UUID,
    "transactionId" UUID,
    "nature" "NatureEncaissement" NOT NULL,
    "moyen" "MoyenPaiement" NOT NULL,
    "montant" INTEGER NOT NULL,
    "referenceExterne" TEXT,
    "commentaire" TEXT,
    "encaisseParId" UUID,
    "encaisseLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "encaissement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction_paiement" (
    "id" UUID NOT NULL,
    "cleIdempotence" TEXT NOT NULL,
    "reservationId" UUID NOT NULL,
    "operateur" "MoyenPaiement" NOT NULL,
    "fournisseur" TEXT NOT NULL,
    "referenceOperateur" TEXT,
    "telephonePayeur" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "statut" "StatutTransaction" NOT NULL DEFAULT 'INITIEE',
    "message" TEXT,
    "requete" JSONB,
    "reponse" JSONB,
    "nbVerifications" INTEGER NOT NULL DEFAULT 0,
    "derniereVerification" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transaction_paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facture" (
    "numero" TEXT NOT NULL,
    "reservationId" UUID NOT NULL,
    "dateEmission" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "montantTotal" INTEGER NOT NULL,
    "statut" "StatutFacture" NOT NULL DEFAULT 'EMISE',

    CONSTRAINT "facture_pkey" PRIMARY KEY ("numero")
);

-- CreateTable
CREATE TABLE "avoir" (
    "numero" TEXT NOT NULL,
    "factureNumero" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "motif" TEXT NOT NULL,
    "emisLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avoir_pkey" PRIMARY KEY ("numero")
);

-- CreateTable
CREATE TABLE "recu" (
    "numero" TEXT NOT NULL,
    "encaissementId" UUID NOT NULL,
    "type" "TypeRecu" NOT NULL,
    "emisLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recu_pkey" PRIMARY KEY ("numero")
);

-- CreateTable
CREATE TABLE "sequence_numerotation" (
    "type" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "dernierNumero" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sequence_numerotation_pkey" PRIMARY KEY ("type","annee")
);

-- CreateTable
CREATE TABLE "utilisateur" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "identifiant" TEXT NOT NULL,
    "motDePasseHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_audit" (
    "id" UUID NOT NULL,
    "utilisateurId" UUID,
    "action" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "entiteId" TEXT,
    "avant" JSONB,
    "apres" JSONB,
    "date" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "reservationId" UUID,
    "canal" "CanalNotification" NOT NULL,
    "modele" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "statut" "StatutNotification" NOT NULL DEFAULT 'PREVUE',
    "prevueLe" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "envoyeeLe" TIMESTAMPTZ(3),
    "erreur" TEXT,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "code_otp" (
    "id" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expireLe" TIMESTAMPTZ(3) NOT NULL,
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "utilise" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "code_otp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media" (
    "id" UUID NOT NULL,
    "type" "TypeMedia" NOT NULL,
    "emplacement" "EmplacementMedia" NOT NULL,
    "zoneId" UUID,
    "typeEvenementId" UUID,
    "cle" TEXT NOT NULL,
    "variantes" JSONB NOT NULL DEFAULT '{}',
    "mime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "largeur" INTEGER,
    "hauteur" INTEGER,
    "texteAlt" TEXT NOT NULL DEFAULT '',
    "legende" TEXT NOT NULL DEFAULT '',
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeParId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contenu_site" (
    "cle" TEXT NOT NULL,
    "valeur" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contenu_site_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "_OptionPrestationToTypeEvenement" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_OptionPrestationToTypeEvenement_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "zone_code_key" ON "zone"("code");

-- CreateIndex
CREATE UNIQUE INDEX "type_evenement_code_key" ON "type_evenement"("code");

-- CreateIndex
CREATE UNIQUE INDEX "creneau_typeEvenementId_code_key" ON "creneau"("typeEvenementId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "formule_deco_code_key" ON "formule_deco"("code");

-- CreateIndex
CREATE UNIQUE INDEX "option_prestation_code_key" ON "option_prestation"("code");

-- CreateIndex
CREATE UNIQUE INDEX "client_telephone_key" ON "client"("telephone");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_reference_key" ON "reservation"("reference");

-- CreateIndex
CREATE INDEX "reservation_debut_idx" ON "reservation"("debut");

-- CreateIndex
CREATE INDEX "reservation_statut_idx" ON "reservation"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "occupation_reservationId_key" ON "occupation"("reservationId");

-- CreateIndex
CREATE INDEX "occupation_zoneId_debut_idx" ON "occupation"("zoneId", "debut");

-- CreateIndex
CREATE UNIQUE INDEX "caution_reservationId_key" ON "caution"("reservationId");

-- CreateIndex
CREATE INDEX "session_caisse_caissiereId_statut_idx" ON "session_caisse"("caissiereId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "encaissement_transactionId_key" ON "encaissement"("transactionId");

-- CreateIndex
CREATE INDEX "encaissement_reservationId_idx" ON "encaissement"("reservationId");

-- CreateIndex
CREATE INDEX "encaissement_sessionId_idx" ON "encaissement"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "transaction_paiement_cleIdempotence_key" ON "transaction_paiement"("cleIdempotence");

-- CreateIndex
CREATE UNIQUE INDEX "transaction_paiement_referenceOperateur_key" ON "transaction_paiement"("referenceOperateur");

-- CreateIndex
CREATE INDEX "transaction_paiement_reservationId_idx" ON "transaction_paiement"("reservationId");

-- CreateIndex
CREATE UNIQUE INDEX "facture_reservationId_key" ON "facture"("reservationId");

-- CreateIndex
CREATE UNIQUE INDEX "recu_encaissementId_key" ON "recu"("encaissementId");

-- CreateIndex
CREATE UNIQUE INDEX "utilisateur_identifiant_key" ON "utilisateur"("identifiant");

-- CreateIndex
CREATE INDEX "journal_audit_entite_entiteId_idx" ON "journal_audit"("entite", "entiteId");

-- CreateIndex
CREATE INDEX "journal_audit_date_idx" ON "journal_audit"("date");

-- CreateIndex
CREATE INDEX "notification_statut_prevueLe_idx" ON "notification"("statut", "prevueLe");

-- CreateIndex
CREATE INDEX "media_emplacement_ordre_idx" ON "media"("emplacement", "ordre");

-- CreateIndex
CREATE INDEX "_OptionPrestationToTypeEvenement_B_index" ON "_OptionPrestationToTypeEvenement"("B");

-- AddForeignKey
ALTER TABLE "creneau" ADD CONSTRAINT "creneau_typeEvenementId_fkey" FOREIGN KEY ("typeEvenementId") REFERENCES "type_evenement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarif" ADD CONSTRAINT "tarif_typeEvenementId_fkey" FOREIGN KEY ("typeEvenementId") REFERENCES "type_evenement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarif" ADD CONSTRAINT "tarif_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarif" ADD CONSTRAINT "tarif_creneauId_fkey" FOREIGN KEY ("creneauId") REFERENCES "creneau"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fermeture" ADD CONSTRAINT "fermeture_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_typeEvenementId_fkey" FOREIGN KEY ("typeEvenementId") REFERENCES "type_evenement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_creneauId_fkey" FOREIGN KEY ("creneauId") REFERENCES "creneau"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_formuleDecoId_fkey" FOREIGN KEY ("formuleDecoId") REFERENCES "formule_deco"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_cguVersion_fkey" FOREIGN KEY ("cguVersion") REFERENCES "conditions_generales"("version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_creeParId_fkey" FOREIGN KEY ("creeParId") REFERENCES "utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ligne_reservation" ADD CONSTRAINT "ligne_reservation_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupation" ADD CONSTRAINT "occupation_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupation" ADD CONSTRAINT "occupation_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestataire_externe" ADD CONSTRAINT "prestataire_externe_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "caution" ADD CONSTRAINT "caution_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_caisse" ADD CONSTRAINT "session_caisse_caissiereId_fkey" FOREIGN KEY ("caissiereId") REFERENCES "utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encaissement" ADD CONSTRAINT "encaissement_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encaissement" ADD CONSTRAINT "encaissement_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "session_caisse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encaissement" ADD CONSTRAINT "encaissement_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transaction_paiement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encaissement" ADD CONSTRAINT "encaissement_encaisseParId_fkey" FOREIGN KEY ("encaisseParId") REFERENCES "utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_paiement" ADD CONSTRAINT "transaction_paiement_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facture" ADD CONSTRAINT "facture_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avoir" ADD CONSTRAINT "avoir_factureNumero_fkey" FOREIGN KEY ("factureNumero") REFERENCES "facture"("numero") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recu" ADD CONSTRAINT "recu_encaissementId_fkey" FOREIGN KEY ("encaissementId") REFERENCES "encaissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_audit" ADD CONSTRAINT "journal_audit_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "code_otp" ADD CONSTRAINT "code_otp_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_typeEvenementId_fkey" FOREIGN KEY ("typeEvenementId") REFERENCES "type_evenement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_creeParId_fkey" FOREIGN KEY ("creeParId") REFERENCES "utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_OptionPrestationToTypeEvenement" ADD CONSTRAINT "_OptionPrestationToTypeEvenement_A_fkey" FOREIGN KEY ("A") REFERENCES "option_prestation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_OptionPrestationToTypeEvenement" ADD CONSTRAINT "_OptionPrestationToTypeEvenement_B_fkey" FOREIGN KEY ("B") REFERENCES "type_evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
