import { Logger, LogLevel } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

/**
 * Règles communes à tous les logs de l'API.
 *  - Les logs servent au dépannage (console du serveur) ; l'historique officiel des actions
 *    sensibles reste la table journal_audit (voir AuditService).
 *  - Jamais de donnée personnelle ni de secret : numéros masqués, identifiants raccourcis,
 *    aucun corps de requête, mot de passe, code SMS ou jeton.
 */

const ORDRE: LogLevel[] = ['error', 'warn', 'log', 'debug', 'verbose'];

/** Niveaux affichés selon LOG_LEVEL (par défaut : « log » en production, « debug » ailleurs). */
export function niveauxDeLog(): LogLevel[] {
  const defaut: LogLevel = process.env.NODE_ENV === 'production' ? 'log' : 'debug';
  const rang = ORDRE.indexOf(process.env.LOG_LEVEL as LogLevel);
  return ORDRE.slice(0, (rang >= 0 ? rang : ORDRE.indexOf(defaut)) + 1);
}

/** "+22376123456" → "+223****3456" : assez pour reconnaître un dossier, pas pour rappeler le client. */
export function masquerTelephone(telephone: string): string {
  return telephone.length > 8 ? `${telephone.slice(0, 4)}****${telephone.slice(-4)}` : '****';
}

/** Masque les e-mails et les numéros, et raccourcit les UUID, dans un texte libre. */
export function masquerTexte(texte: string): string {
  return texte
    .replace(/([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '$1')
    .replace(/[^\s@«»]+@[^\s@«»]+/g, '[e-mail]')
    .replace(/(?<![0-9a-z])\+?\d(?:[\s.\-()]?\d){7,}/g, '[numéro]');
}

/**
 * Raccourcit un UUID à ses 8 premiers caractères. L'identifiant complet d'une réservation
 * donne accès à sa page de suivi : il ne doit donc pas traîner dans les logs.
 */
export function court(id: string | null | undefined): string {
  if (!id) return '-';
  return /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id) ? id.slice(0, 8) : id;
}

const http = new Logger('HTTP');

/**
 * Une ligne par requête : méthode, route, statut, durée, auteur et motif d'un refus.
 * On écrit le modèle de la route (« /guichet/clients/:telephone ») et non l'adresse appelée,
 * qui peut contenir un numéro ou un identifiant secret.
 */
export function journalHttp(req: Request, res: Response, suite: NextFunction) {
  // Les photos sont servies en masse : les journaliser noierait le reste.
  if (req.path.startsWith('/media/')) return suite();
  const debut = Date.now();
  res.on('finish', () => {
    const route = req.route?.path ?? '(route inconnue)';
    // Sans client connecté, req.client désigne la connexion réseau de Node : d'où le test sur `sub`.
    const { utilisateur, client } = req as Request & { utilisateur?: { sub: string; role: string }; client?: { sub?: string } };
    const auteur = utilisateur ? `${utilisateur.role} ${court(utilisateur.sub)}` : client?.sub ? `client ${court(client.sub)}` : 'anonyme';
    const motif = res.locals.motif ? ` — ${masquerTexte(String(res.locals.motif))}` : '';
    const ligne = `${req.method} ${route} → ${res.statusCode} (${Date.now() - debut} ms, ${auteur})${motif}`;
    if (res.statusCode >= 500) http.error(ligne);
    else if (res.statusCode >= 400) http.warn(ligne);
    else if (req.method === 'GET') http.debug(ligne); // lectures : utiles en développement seulement
    else http.log(ligne);
  });
  suite();
}
