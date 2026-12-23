-- Numéro qui a payé par mobile money. Facultatif en base : les encaissements déjà enregistrés n'en ont pas.
ALTER TABLE "encaissement" ADD COLUMN "telephonePayeur" TEXT;
