# @pravyo/db

Cached MongoDB connection, shared identity/portfolio schemas, and assessment schemas. `models/cas/` holds the assessment models. Pure assessment constants come from `@pravyo/core`.

Application-owned schemas remain in `apps/pravyo/models`. Some files there intentionally re-export these shared models; each schema has one implementation. The app's connection wrapper also performs app-specific initialization.

See [model ownership](../../docs/architecture/system-architecture.md).
