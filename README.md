# Fleet Management / Angular

[Leia em português](./README.pt-BR.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Free](https://img.shields.io/badge/price-free-brightgreen)

A fleet manager built with Angular 19, TypeScript and Tailwind CSS v4, for a company that runs its own vehicles: vehicles with documents and insurance, drivers with licence and points, trips with a departure and arrival checklist, maintenance with a preventive plan by mileage and by date, fuel entries and fines. Fuel economy is worked out between full tanks — a partial fill does not close the calculation, it accumulates until the next full one — and cost per kilometre comes from maintenance, fuel and fines over the distance actually driven. The overdue-maintenance alert tells you which condition fired, mileage or date, and by how much. The odometer never goes backwards: an entry below the current reading is refused with the two numbers on screen. Twenty-two vehicles, sixteen drivers and months of entries ship as seed data, persisted to `localStorage`, so nothing needs a backend.

Live preview: https://template.dev.br/preview/fleet-angular/

## Pages included

15 screens, covering the public site and the authenticated area:

- Home: the numbers of the operation, what the system controls, how it works, testimonials and plans
- Features: preventive maintenance, cost per kilometre, trip checklist and fines, each with its own detail
- Fleet: the vehicle types covered — light, van, truck, bus — with specifications
- Pricing: plans by fleet size, with a comparison and an FAQ
- Contact: validated contact form
- Login and Register: standalone auth screens
- Dashboard: active vehicles, vehicles in the shop, cost per kilometre, average economy, a cost-by-category chart, maintenance coming due and open fines
- Vehicles: table with search and filters by type and status, showing plate, model, year, odometer and current driver
- Vehicle: five tabs — record, maintenance, fuel, trips and fines
- Drivers: CRUD with licence, category, expiry, points and the vehicle they are assigned to
- Trips: origin, destination, distance, driver, vehicle and the departure and arrival checklists
- Maintenance: open orders and the preventive plan by mileage and date, with cost and workshop
- Fuel: entries with litres, amount, station and odometer, with the economy worked out
- Settings: profile, company, alert thresholds in kilometres and days, theme and language
- Not found: 404 page

## Tech stack

- Angular 19 with standalone components and signals
- Tailwind CSS v4 compiled by the Tailwind CLI into `src/styles.tw.css`
- `@angular/service-worker` for the installable PWA
- Angular Router with lazy `loadComponent` and a `CanActivateFn` guard
- Transloco 8 for translations (en, es, pt-BR)
- ApexCharts 5 via ng-apexcharts
- RxJS 7.8

## Requirements

- Node.js 18 or newer
- npm

## Getting started

```bash
npm install
npm start
```

The `start` script builds the Tailwind stylesheet and then runs `ng serve`. Authentication is simulated in a signal-based store, so no backend is needed. Demo credentials:

- `gestor@rodagem.com` / `demo123`

Any non-empty email and password logs in; the pair above is the account suggested on the login screen and the one the seed data belongs to.

## Build for production

```bash
npm run build
```

Builds the stylesheet and then the Angular bundle into `dist/`.

## Project structure

```
src/app/
├── components/{app,layout,fl,ui}/
├── core/              data, services, guards, page-title
├── pages/{public,app}/
└── app.routes.ts
public/assets/i18n/   en.json, es.json, pt-BR.json
```

## Theming and customization

Tailwind CSS v4 is configured in CSS, not in a JavaScript config file. The stylesheet imports Tailwind, declares the dark variant and defines the design tokens inside `@theme`: the Outfit font family, extra breakpoints and the brand color ramp (`--color-brand-25` through `--color-brand-950`). Semantic surface tokens use the `--tx-` prefix. Dark mode is a class on the root element, toggled at runtime and persisted. Vehicle types, maintenance items and fine codes are data, so extending any of them is a data change rather than a template change.

## Internationalization

Three locales ship with the template: English, Spanish and Brazilian Portuguese. The browser language is detected on first load and the header switcher persists the choice. Plurals use the CLDR rules of the active language, so counts read correctly in all three. Dates, currency and durations are formatted per locale.

## The same system in other stacks

The same system exists in five stacks, all sharing the screens and the visual identity, and all of them are free:

- React 19: https://github.com/danilo62x/fleet-react
- Vue 3.5: https://github.com/danilo62x/fleet-vue3
- Laravel 11 + Blade: https://github.com/danilo62x/fleet-laravel
- Static HTML: https://github.com/danilo62x/fleet-html

The full catalog of free and paid templates is at https://template.dev.br

## Support this project

This template is free and MIT licensed. If it saves you time, you can support the work with a donation at https://template.dev.br/doar?template=fleet-angular

## License

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
