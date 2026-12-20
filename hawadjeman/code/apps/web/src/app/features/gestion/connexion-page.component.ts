import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService, messageErreur } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-connexion-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fond">
      <div class="container page">
        <form class="box" (ngSubmit)="connexion()">
          <img src="assets/logo-vertical.png" alt="" class="logo" />
          <div class="titres">
            <span class="eyebrow">Espace gestion</span>
            <h1>Bon retour parmi nous</h1>
            <p class="muted">Caissières et administrateurs</p>
          </div>
          <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
          <div><label>Identifiant</label><input name="id" [(ngModel)]="identifiant" autocomplete="username" autofocus /></div>
          <div><label>Mot de passe</label><input name="mdp" type="password" [(ngModel)]="motDePasse" autocomplete="current-password" /></div>
          <button class="btn btn-emerald btn-lg" [disabled]="envoi || !identifiant || !motDePasse">{{ envoi ? 'Connexion…' : 'Se connecter' }}</button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .fond {
      min-height: calc(100vh - var(--header-h));
      background:
        radial-gradient(700px 420px at 15% 10%, rgba(197, 167, 95, .18), transparent 60%),
        radial-gradient(800px 500px at 90% 90%, rgba(26, 69, 52, .16), transparent 60%);
      display: grid;
      align-items: center;
    }
    .box {
      max-width: 420px;
      margin: 0 auto;
      display: grid;
      gap: 16px;
      padding: 36px 32px;
      border-radius: 28px;
      background: rgba(255, 255, 255, .82);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, .9);
      box-shadow: var(--sh-3);
    }
    .titres { text-align: center; }
    .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; color: var(--hdp-gold-dark); }
    .box h1 { font-family: var(--font-titre); letter-spacing: .01em; margin: 6px 0 4px; font-size: 1.7rem; }
    .box p { margin: 0; }
    .logo { height: 96px; margin: 0 auto; border-radius: 18px; box-shadow: 0 14px 30px -14px rgba(8, 40, 35,.6); }
    @media (max-width: 480px) { .box { padding: 28px 20px; } }
  `],
})
export class ConnexionPageComponent {
  identifiant = '';
  motDePasse = '';
  erreur = '';
  envoi = false;

  constructor(private readonly api: ApiService, private readonly auth: AuthService, private readonly router: Router, private readonly route: ActivatedRoute) {}

  connexion() {
    this.envoi = true;
    this.erreur = '';
    this.api.connexion(this.identifiant.trim(), this.motDePasse).subscribe({
      next: (r) => {
        this.auth.connecterPersonnel(r.jeton, r.utilisateur);
        this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('retour') || '/gestion');
      },
      error: (e) => {
        this.envoi = false;
        this.erreur = messageErreur(e);
      },
    });
  }
}
