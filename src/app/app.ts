import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar no-print">
      <a class="brand" routerLink="/">
        <span class="logo" aria-hidden="true">♪</span>
        <span>Musikquiz <small>für Posaunenchöre & große Gruppen</small></span>
      </a>
      <nav>
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }"
          >Quizze</a
        >
        <a routerLink="/katalog" routerLinkActive="active">Fragenkatalog</a>
      </nav>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.6rem 1.25rem;
      background: var(--navy);
      color: #fff;
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      color: #fff;
      text-decoration: none;
      font-weight: 700;
      font-size: 1.15rem;
      small {
        display: block;
        font-weight: 400;
        font-size: 0.75rem;
        opacity: 0.75;
      }
    }
    .logo {
      display: grid;
      place-items: center;
      width: 2.2rem;
      height: 2.2rem;
      border-radius: 50%;
      background: var(--brass);
      color: var(--navy);
      font-size: 1.3rem;
    }
    nav {
      display: flex;
      gap: 0.25rem;
      a {
        color: #dfe3f0;
        text-decoration: none;
        padding: 0.4rem 0.8rem;
        border-radius: 7px;
        &:hover {
          background: rgb(255 255 255 / 10%);
        }
        &.active {
          background: rgb(255 255 255 / 16%);
          color: #fff;
        }
      }
    }
  `,
})
export class App {}
