import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Hash-Routing, damit auch statisches Hosting (z. B. GitHub Pages) bei jedem Link die App ausliefert.
    provideRouter(routes, withHashLocation(), withComponentInputBinding()),
  ],
};
