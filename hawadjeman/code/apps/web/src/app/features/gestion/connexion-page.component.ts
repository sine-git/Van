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
    <div class="container page">
      <form class="card box" (ngSubmit)="connexion()">
        <img src="assets/logo-vertical.png" alt="" class="logo" />
        <h1>Espace gestion</h1>
        <p class="muted">Caissières et administrateurs</p>
        <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
        <div><label>Identifiant</label><input name="id" [(ngModel)]="identifiant" autocomplete="username" autofocus /></div>
        <div><label>Mot de passe</label><input name="mdp" type="password" [(ngModel)]="motDePasse" autocomplete="current-password" /></div>
        <button class="btn btn-emerald" [disabled]="envoi || !identifiant || !motDePasse">{{ envoi ? 'Connexion…' : 'Se connecter' }}</button>
      </form>
    </div>
  `,
  styles: [`
    .box { max-width: 380px; margin: 30px auto; display: grid; gap: 12px; text-align: center; }
    .box > div { text-align: left; }
    .box h1 { margin: 0; }
    .box p { margin: 0; }
    .logo { height: 90px; margin: 0 auto; border-radius: 8px; }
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
