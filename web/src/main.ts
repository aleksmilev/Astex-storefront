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
  .then(() => errorHandler.start(document))
  .catch((err) => console.error(err));
