import { ErrorHandler } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { SentryErrorHandler } from './app/core/monitoring/sentry-error-handler';

const errorHandler = new SentryErrorHandler();

bootstrapApplication(App, {
  ...appConfig,
  providers: [...appConfig.providers, { provide: ErrorHandler, useValue: errorHandler }],
})
  .then((appRef) => {
    void errorHandler.start(document);
    // Hydration is done and the app answers clicks. The e2e suite waits for this attribute before it interacts.
    void appRef.whenStable().then(() => document.documentElement.setAttribute('data-app-ready', ''));
  })
  .catch((err) => console.error(err));
