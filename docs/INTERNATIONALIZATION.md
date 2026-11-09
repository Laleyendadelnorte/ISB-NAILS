# Internationalization

Routes are prefixed with `do`, `us` or `ve`. Dominican Republic defaults to Spanish (`es-DO`, DOP), United States to English (`en-US`, USD), Venezuela to Spanish (`es-VE`, VES). Market data and policy are read from the API. Currency amounts are independent seeded examples, never exchange-rate conversions.

`src/lib/i18n.ts` contains typed Spanish and English interface copy, market configuration, category labels and `Intl.NumberFormat` currency formatting. Spanish and English dictionaries have the same enforced keys. Long-form product/course/lesson copy is owned by the backend catalog and must be maintained in each market's records. Common backend validation/authentication/stock/approval errors are translated centrally by `localizeError`; new backend error messages should be added there or preferably migrated to stable localized error codes.

`StoreProvider` sets the document language, saves `isb-market` in localStorage and a SameSite=Lax one-year preference cookie, then refreshes cart/favorites for the selected market. The coordinator's root proxy/layout sets the initial server HTML language from the URL. Market changes preserve the current route; products and courses must have corresponding slugs across markets to preserve deep links. Missing products render a recoverable error state; inventory is never substituted.

Every route has its own canonical and alternate links for es-DO/en-US/es-VE and x-default. Product/course title and description metadata comes from the same PostgreSQL service as the API. All preview pages inherit the root noindex policy. Learning/certificate routes explicitly remain noindex. User sessions span markets, while products, cart and distributor approvals remain scoped to the chosen market. Own orders and learning list can include the user's records across markets.

The desktop and mobile country selector names country code, currency and interface language; country names remain recognizable native names. Account access links preserve a safe same-market return path. Component error, empty and loading copy uses the active language. Fixed brand names (ISB Nails, ISB Academy, Acrygel) are intentionally preserved.
