import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

/** Variantes du logo : « clair » (vert et or, pour fond blanc) et « noir » (ticket de caisse). */
export type VarianteLogo = 'clair' | 'noir';

const cache = new Map<VarianteLogo, Buffer | null>();

/**
 * Logo de l'établissement pour les documents (PDF, Excel), lu une seule fois.
 * Cherche le dossier assets/ de l'API, que l'on soit lancé depuis les sources ou depuis dist/.
 * Renvoie null si le fichier manque : le document est alors produit sans logo.
 */
export function logo(variante: VarianteLogo = 'clair'): Buffer | null {
  if (!cache.has(variante)) {
    const nom = `logo-${variante}.png`;
    const chemin = [join(process.cwd(), 'assets', nom), join(__dirname, '..', '..', 'assets', nom), join(__dirname, '..', '..', '..', 'assets', nom)].find(existsSync);
    cache.set(variante, chemin ? readFileSync(chemin) : null);
  }
  return cache.get(variante) ?? null;
}
