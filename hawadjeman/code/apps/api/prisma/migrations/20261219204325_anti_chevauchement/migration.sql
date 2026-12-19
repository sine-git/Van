-- ─────────────────────────────────────────────────────────────────────────────
-- Contraintes métier que Prisma ne sait pas exprimer.
-- ─────────────────────────────────────────────────────────────────────────────

-- btree_gist permet de mélanger "égal" (même zone) et "chevauche" (plages horaires)
-- dans une même contrainte d'exclusion.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- RG-01 + RG-02 : deux occupations actives d'une même zone ne peuvent pas se chevaucher.
-- La plage va du début de l'événement jusqu'à « fin réelle + battement de 3 h »
-- (finBlocage est calculé par l'API). '[)' = début inclus, fin exclue :
-- un événement peut commencer exactement à la fin du blocage précédent.
-- Les occupations libérées (annulation, blocage expiré) ne comptent plus.
ALTER TABLE "occupation"
  ADD CONSTRAINT "occupation_sans_chevauchement"
  EXCLUDE USING gist (
    "zoneId" WITH =,
    tstzrange("debut", "finBlocage", '[)') WITH &&
  )
  WHERE ("statut" <> 'LIBEREE');

ALTER TABLE "occupation"
  ADD CONSTRAINT "occupation_plage_valide" CHECK ("finBlocage" > "debut");

-- Une caissière ne peut avoir qu'une seule session de caisse ouverte.
CREATE UNIQUE INDEX "session_caisse_une_ouverte_par_caissiere"
  ON "session_caisse" ("caissiereId")
  WHERE ("statut" = 'OUVERTE');

-- Garde-fous sur les montants.
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_montants_positifs"
  CHECK ("totalFige" >= 0 AND "acompteMinimum" >= 0 AND "nbPersonnes" > 0 AND "heuresSup" >= 0);
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_horaires_valides"
  CHECK ("finPrevue" > "debut");
ALTER TABLE "caution" ADD CONSTRAINT "caution_retenue_valide"
  CHECK ("montantRetenu" >= 0 AND "montantRetenu" <= "montant");
