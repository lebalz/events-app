# Architecture

Events App is a static frontend used together with the [events-api](https://github.com/lebalz/events-api) backend, which serves the dynamic content: events, event groups, users, departments, semesters, registration periods, jobs (imports and Untis syncs) and Untis timetable data. We utilize the latest ES language features, including `async`/`await`, decorators and types.

## Frontend

The frontend is a React application on top of [Docusaurus](https://docusaurus.io/). It uses [MobX](https://mobx.js.org/) for state management and [Infima](https://infima.dev/) for styling components with scss-modules. Unless global, state logic and styles are co-located with React components together with their subcomponents to make the component tree easier to manage. The site is available in German (default) and French (`i18n/`).

```
.
├── bin                 - helper bash scripts (e.g. to crop or scale .mp4 videos for the docs)
├── docs                - user and developer documentation, rendered by the app itself
├── i18n                - translations (de, fr)
├── src
│   ├── api             - axios api endpoints and the backend's record types, one module per resource
│   ├── auth-client.ts  - better-auth client (email, Microsoft and GitHub sign-in, one-time tokens for socket.io)
│   ├── components      - React components; shared building blocks live in `components/shared`
│   ├── css             - global css files, e.g. for Infima overrides
│   ├── hooks           - reusable React hooks
│   ├── models          - MobX models (`ApiModel` subclasses) wrapping api records; `Untis/` for timetable data
│   ├── pages           - docusaurus pages (calendar, table, gantt, admin, user, …)
│   ├── plugins         - remark plugins, the dynamic-routes plugin and the sentry plugin
│   ├── stores          - MobX stores (`iStore` subclasses) and view stores (`ViewStores/`)
│   ├── theme           - docusaurus theme overrides (Root, Layout, MDXComponents, NavbarItem)
│   └── types           - global type declarations (e.g. `EventsCustomFields`)
└── static              - static assets
```

### Data flow

1. **Api** (`src/api/*.ts`): one function per endpoint, using the shared axios instance from `src/api/base.ts` (`withCredentials`, base url `${BACKEND_URL}/api/v1/`) and taking an `AbortSignal`. Generic CRUD calls live in `src/api/api_model.ts`.
2. **Stores** (`src/stores/*Store.ts`): extend `iStore`, declare their routes with an `EndPoint` (public and/or authorized) and run requests through `withAbortController`, which tracks the request state (`apiStateFor`). `RootStore` loads public data first and authorized data after login, and reloads semester-scoped stores when the selected semester changes.
3. **Models** (`src/models/*.ts`): extend `ApiModel`, keep the pristine record, expose editable props, dirty state and `save`/`destroy` through their store.
4. **Real-time updates**: `SocketDataStore` connects to the events-api via socket.io (authenticated with a better-auth one-time token) and applies `NEW_RECORD`, `CHANGED_RECORD` and `DELETED_RECORD` events to the store mapped in `RecordStoreMap` (`src/stores/IoEventTypes.ts`). Models are only replaced by newer `updatedAt` versions.
5. **View state** (`src/stores/ViewStores/`): `ViewStore` holds the UI state that outlives a component, e.g. the selected semester, event tables and filters, admin tables and colors.

### Configuration

Environment variables (see README) are read in `docusaurus.config.ts` and passed to the client as `customFields`, typed by `EventsCustomFields` (`src/types/eventsCustomFields.d.ts`) and read through `src/components/utils/customFields.ts`.

### Adding a record type

A new record type (e.g. a room) touches every layer. Do steps 2–6 in the same change:

1. **events-api**: Prisma model, controller, routes and the socket notifications for the record (separate repository, separate pull request).
2. **Api** (`src/api/<record>.ts`): the record type as the api returns it, and the endpoint functions beyond the generic CRUD calls.
3. **Model** (`src/models/<Record>.ts`): an `ApiModel` subclass; convert dates with `toLocalDate`/`toGlobalDate`.
4. **Store** (`src/stores/<Record>Store.ts`): an `iStore` subclass with an `EndPoint`, created in `RootStore` and registered with `subscribeTo`.
5. **Real-time updates** (`src/stores/IoEventTypes.ts`): add the record to `RecordType`, `TypeRecordMap` and `RecordStoreMap`. Without this step the store silently misses live updates.
6. **Translations**: run `yarn write-translations --locale fr` for new labels.

### Pages and routes

Static pages live in `src/pages/` and read their parameters from the query string (e.g. `/user?user-tab=events`). Routes with a path parameter that only exists at runtime (e.g. `/unsubscribe/<id>`) are registered in the `plugin-dynamic-routes` options in `docusaurus.config.ts`; their path must start and end with `/`, and the component parses the rest of the url.
