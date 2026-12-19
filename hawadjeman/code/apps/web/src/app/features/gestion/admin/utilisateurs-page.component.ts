import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, messageErreur } from '../../../core/api.service';
import { AuthService } from '../../../core/auth.service';
import { Role, Utilisateur } from '../../../core/models';

@Component({
  selector: 'app-utilisateurs-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-head"><div><h1>Utilisateurs</h1><p>Caissières et administrateurs. Un compte désactivé ne peut plus se connecter.</p></div></div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <div class="alert alert-ok" *ngIf="message">{{ message }}</div>

    <section class="card" style="margin-bottom: 14px">
      <h3>Nouveau compte</h3>
      <div class="grid-4">
        <div><label>Nom affiché</label><input [(ngModel)]="n.nom" maxlength="80" placeholder="Ex. : Aminata (caisse)" /></div>
        <div><label>Identifiant</label><input [(ngModel)]="n.identifiant" maxlength="40" placeholder="ex. caisse2" /></div>
        <div><label>Mot de passe (10 caractères min.)</label><input type="password" [(ngModel)]="n.motDePasse" autocomplete="new-password" /></div>
        <div><label>Rôle</label><select [(ngModel)]="n.role"><option value="CAISSIERE">Caissière</option><option value="ADMIN">Administrateur</option></select></div>
      </div>
      <button class="btn btn-emerald" style="margin-top: 10px" (click)="creer()" [disabled]="!n.nom || !n.identifiant || n.motDePasse.length < 10">Créer le compte</button>
    </section>

    <section class="card">
      <table class="table">
        <tr><th>Nom</th><th>Identifiant</th><th>Rôle</th><th>Actif</th><th>Nouveau mot de passe</th><th></th></tr>
        <tr *ngFor="let u of liste">
          <td><input [(ngModel)]="u.nom" /></td>
          <td>{{ u.identifiant }}</td>
          <td><select [(ngModel)]="u.role" [disabled]="u.id === moi"><option value="CAISSIERE">Caissière</option><option value="ADMIN">Administrateur</option></select></td>
          <td><input type="checkbox" [(ngModel)]="u.actif" [disabled]="u.id === moi" style="width: auto" /></td>
          <td><input type="password" [(ngModel)]="mdp[u.id]" placeholder="laisser vide" autocomplete="new-password" /></td>
          <td><button class="btn btn-emerald btn-sm" (click)="sauver(u)">Enregistrer</button></td>
        </tr>
      </table>
    </section>
  `,
})
export class UtilisateursPageComponent implements OnInit {
  liste: Utilisateur[] = [];
  mdp: Record<string, string> = {};
  n = { nom: '', identifiant: '', motDePasse: '', role: 'CAISSIERE' as Role };
  erreur = '';
  message = '';
  moi = '';

  constructor(private readonly api: ApiService, auth: AuthService) {
    this.moi = auth.utilisateur?.id ?? '';
  }

  ngOnInit() {
    this.charger();
  }

  charger() {
    this.api.utilisateurs().subscribe({ next: (l) => (this.liste = l), error: (e) => (this.erreur = messageErreur(e)) });
  }

  creer() {
    this.api.creerUtilisateur({ ...this.n, identifiant: this.n.identifiant.trim().toLowerCase() }).subscribe({
      next: () => { this.message = 'Compte créé.'; this.erreur = ''; this.n = { nom: '', identifiant: '', motDePasse: '', role: 'CAISSIERE' }; this.charger(); },
      error: (e) => { this.erreur = messageErreur(e); this.message = ''; },
    });
  }

  sauver(u: Utilisateur) {
    const corps: any = { nom: u.nom, role: u.role, actif: u.actif };
    if (this.mdp[u.id]) corps.motDePasse = this.mdp[u.id];
    this.api.modifierUtilisateur(u.id, corps).subscribe({
      next: () => { this.message = 'Compte mis à jour.'; this.erreur = ''; this.mdp[u.id] = ''; },
      error: (e) => { this.erreur = messageErreur(e); this.message = ''; },
    });
  }
}
