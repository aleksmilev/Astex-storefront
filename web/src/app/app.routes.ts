import { isDevMode } from '@angular/core';
import { Route, Routes } from '@angular/router';
import { authGuard, guestOnlyGuard } from './core/auth/guards';
import { homeResolver } from './features/home/home.resolver';
import {
  categoryResolver,
  categoryTitle,
  listingResolver,
  searchGuard,
} from './features/catalog/listing.resolvers';
import { infoResolver, infoTitle } from './features/info/info.resolver';
import { packsResolver } from './features/packs/packs.resolver';
import { ProductQuestionFormComponent } from './features/product/product-question-form.component';
import { PRODUCT_QUESTION_COMPONENT } from './features/product/product-question.token';
import { productResolver, productTitle } from './features/product/product.resolvers';

const listingPage = () => import('./features/catalog/listing.page').then((m) => m.ListingPage);

const stub = () => import('./pages/stub/stub-page.component').then((m) => m.StubPageComponent);

/**
 * First URL segments of the pages without the newsletter band: cart, favorites, quote, checkout and the account
 * pages (general plan rule 11). Routes under these get `data: { hideNewsletter: true }`; later segments that
 * replace a stub keep the flag by using `newsletterData(path)` or by setting it themselves.
 */
export const HIDE_NEWSLETTER_PATHS: readonly string[] = [
  'kolichka',
  'lyubimi',
  'zapitvane',
  'porachka',
  'vhod',
  'registratsia',
  'zabravena-parola',
  'nova-parola',
  'profil',
];

/** Robots value of every personal and auth page (segment 16 rule 4); the SeoRouteService applies it. */
const PERSONAL_ROBOTS = 'noindex,nofollow';

/** `{ hideNewsletter: true, robots }` for the paths above, otherwise nothing. */
export const newsletterData = (path: string): { hideNewsletter?: true; robots?: string } =>
  HIDE_NEWSLETTER_PATHS.includes(path.split('/')[0])
    ? { hideNewsletter: true, robots: PERSONAL_ROBOTS }
    : {};

/** A placeholder page: the h1 and the document title are the same Bulgarian text. */
const page = (path: string, title: string, children?: Routes): Route => ({
  path,
  title,
  loadComponent: stub,
  data: { heading: title, ...newsletterData(path) },
  ...(children ? { children } : {}),
});

/** A client-rendered auth page. Guest-only pages send a signed-in customer to `/profil`. */
const authPage = (
  path: string,
  title: string,
  loadComponent: Route['loadComponent'],
  guestOnly: boolean,
): Route => ({
  path,
  title,
  loadComponent,
  ...(guestOnly ? { canActivate: [guestOnlyGuard] } : {}),
  data: newsletterData(path),
});

// URL map from general plan §8. Real pages replace the stubs in later segments.
// Keep app.routes.server.ts in step: personal pages are client-rendered.
export const routes: Routes = [
  // Dev-only UI gallery (see src/app/dev). Not registered in production builds.
  ...(isDevMode()
    ? [
        {
          path: '__ui',
          loadComponent: () =>
            import('./dev/ui-gallery.component').then((m) => m.UiGalleryComponent),
        },
      ]
    : []),
  {
    path: '',
    title: 'ИТ техника и решения за бизнеса',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
    data: { cmsPage: 'home' },
    resolve: { home: homeResolver },
  },
  {
    path: 'katalog',
    title: 'Всички продукти',
    loadComponent: listingPage,
    data: { pool: 'all' },
    resolve: { listing: listingResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  {
    // Componentless parent: the category (and the title) resolve once per slug; the child inherits the data and
    // reloads the products on every query-string change.
    path: 'katalog/:categorySlug',
    title: categoryTitle,
    resolve: { category: categoryResolver },
    children: [
      {
        path: '',
        loadComponent: listingPage,
        data: { pool: 'category' },
        resolve: { listing: listingResolver },
        runGuardsAndResolvers: 'paramsOrQueryParamsChange',
      },
    ],
  },
  {
    path: 'promotsii',
    title: 'Промоции',
    loadComponent: listingPage,
    data: { pool: 'promo' },
    resolve: { listing: listingResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  {
    path: 'tarsene',
    title: 'Резултати от търсене',
    loadComponent: listingPage,
    data: { pool: 'search' },
    canActivate: [searchGuard],
    resolve: { listing: listingResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  {
    path: 'produkt/:slug',
    title: productTitle,
    loadComponent: () => import('./features/product/product.page').then((m) => m.ProductPage),
    resolve: { product: productResolver },
    providers: [{ provide: PRODUCT_QUESTION_COMPONENT, useValue: ProductQuestionFormComponent }],
  },
  {
    path: 'paketi',
    title: 'Готови пакети',
    loadComponent: () => import('./features/packs/packs-page.component').then((m) => m.PacksPage),
    resolve: { packs: packsResolver },
  },
  {
    path: 'izrabotka-na-saitove',
    title: 'Изработка на сайтове',
    loadComponent: () =>
      import('./features/websites/websites-page.component').then((m) => m.WebsitesPage),
  },
  {
    path: 'info/:slug',
    title: infoTitle,
    loadComponent: () => import('./features/info/info.page').then((m) => m.InfoPage),
    resolve: { info: infoResolver },
    // The visual editor reloads the page data after a save (same URL).
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'zapitvane',
    title: 'Запитване за оферта',
    loadComponent: () => import('./features/quote/quote-page.component').then((m) => m.QuotePage),
    data: newsletterData('zapitvane'),
  },
  {
    path: 'kolichka',
    title: 'Количка',
    loadComponent: () => import('./features/cart/cart.page').then((m) => m.CartPage),
    data: newsletterData('kolichka'),
  },
  {
    path: 'lyubimi',
    title: 'Любими',
    loadComponent: () => import('./features/favorites/favorites.page').then((m) => m.FavoritesPage),
    data: newsletterData('lyubimi'),
  },
  {
    path: 'porachka',
    title: 'Поръчка',
    loadComponent: () =>
      import('./features/checkout/checkout-page.component').then((m) => m.CheckoutPage),
    data: newsletterData('porachka'),
  },
  {
    path: 'porachka/potvardena',
    title: 'Поръчка потвърдена',
    loadComponent: () =>
      import('./features/checkout/confirmation-page.component').then((m) => m.ConfirmationPage),
    data: newsletterData('porachka'),
  },
  authPage(
    'vhod',
    'Вход',
    () => import('./features/account/auth/login.page').then((m) => m.LoginPage),
    true,
  ),
  authPage(
    'registratsia',
    'Регистрация',
    () => import('./features/account/auth/register.page').then((m) => m.RegisterPage),
    true,
  ),
  authPage(
    'zabravena-parola',
    'Забравена парола',
    () => import('./features/account/auth/forgot-password.page').then((m) => m.ForgotPasswordPage),
    true,
  ),
  authPage(
    'nova-parola',
    'Нова парола',
    () => import('./features/account/auth/reset-password.page').then((m) => m.ResetPasswordPage),
    false,
  ),
  {
    path: 'profil',
    title: 'Моят профил',
    canActivate: [authGuard],
    data: newsletterData('profil'),
    loadComponent: () =>
      import('./features/account/profile/profile-layout.component').then(
        (m) => m.ProfileLayoutComponent,
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/account/profile/profile-overview.component').then(
            (m) => m.ProfileOverviewComponent,
          ),
      },
      {
        path: 'danni',
        loadComponent: () =>
          import('./features/account/profile/profile-details.component').then(
            (m) => m.ProfileDetailsComponent,
          ),
      },
      {
        path: 'porachki',
        loadComponent: () =>
          import('./features/account/profile/profile-orders.component').then(
            (m) => m.ProfileOrdersComponent,
          ),
      },
      {
        path: 'porachki/:number',
        loadComponent: () =>
          import('./features/account/profile/order-detail.component').then(
            (m) => m.OrderDetailComponent,
          ),
      },
    ],
  },
  {
    path: 'abonament',
    title: 'Абонамент',
    data: { robots: PERSONAL_ROBOTS },
    loadComponent: () =>
      import('./features/newsletter/subscription-result.page').then(
        (m) => m.SubscriptionResultPage,
      ),
  },
  {
    path: '**',
    title: 'Страницата не е намерена',
    data: { robots: 'noindex,follow', canonical: false },
    loadComponent: () =>
      import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
