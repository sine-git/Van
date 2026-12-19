import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Utilisateur } from './models';

const CLE_PERSONNEL = 'hdp.personnel';
const CLE_CLIENT = 'hdp.client';

interface SessionStockee<T> {
  jeton: string;
  profil: T;
}

/** Connexions du personnel (caissière, admin) et des clients (code SMS). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  personnel: SessionStockee<Utilisateur> | null = this.lire(CLE_PERSONNEL);
  client: SessionStockee<{ prenom: string; nom: string; telephone: string }> | null = this.lire(CLE_CLIENT, sessionStorage);

  get utilisateur(): Utilisateur | null {
    return this.personnel?.profil ?? null;
  }

  get estAdmin(): boolean {
    return this.utilisateur?.role === 'ADMIN';
  }

  connecterPersonnel(jeton: string, profil: Utilisateur) {
    this.personnel = { jeton, profil };
    localStorage.setItem(CLE_PERSONNEL, JSON.stringify(this.personnel));
  }

  connecterClient(jeton: string, profil: { prenom: string; nom: string; telephone: string }) {
    this.client = { jeton, profil };
    sessionStorage.setItem(CLE_CLIENT, JSON.stringify(this.client));
  }

  deconnecterPersonnel() {
    this.personnel = null;
    localStorage.removeItem(CLE_PERSONNEL);
  }

  deconnecterClient() {
    this.client = null;
    sessionStorage.removeItem(CLE_CLIENT);
  }

  private lire<T>(cle: string, stockage: Storage = localStorage): SessionStockee<T> | null {
    try {
      const brut = stockage.getItem(cle);
      if (!brut) return null;
      const s = JSON.parse(brut) as SessionStockee<T>;
      const charge = JSON.parse(atob(s.jeton.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return charge.exp * 1000 > Date.now() ? s : null;
    } catch {
      return null;
    }
  }
}

/** Ajoute le bon jeton selon la route appelée ; une session expirée renvoie à la connexion. */
export const jetonInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const estClient = req.url.includes('/public/espace-client/');
  const jeton = estClient ? auth.client?.jeton : req.url.includes('/public/') ? null : auth.personnel?.jeton;
  const requete = jeton ? req.clone({ setHeaders: { Authorization: `Bearer ${jeton}` } }) : req;
  return next(requete).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && jeton) {
        if (estClient) {
          auth.deconnecterClient();
        } else {
          auth.deconnecterPersonnel();
          router.navigate(['/gestion/connexion'], { queryParams: { retour: router.url } });
        }
      }
      return throwError(() => e);
    }),
  );
};

export const personnelGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.personnel) return true;
  return inject(Router).createUrlTree(['/gestion/connexion'], { queryParams: { retour: state.url } });
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.estAdmin ? true : inject(Router).createUrlTree(['/gestion']);
};
