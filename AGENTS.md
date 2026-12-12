# Agent rules

NEVER build outbox/texting/email notification machinery or cron/worker services. External events = Openfront Commerce webhooks (features/webhooks) only.

NEVER add `setInterval`/`setTimeout` loops in `instrumentation.ts` (or anywhere else in the server) or any background timer. Time-based state (bed holds, unconfirmed appointment requests, unconfirmed card payments) advances idempotently on the request that reads or touches it (`advanceTimedStates`) or by the staff Refresh button on Inpatient operations.

## Where things live (read this before adding a feature)

A small hospital's day, and the file that owns each step. Read the nearest neighbour first and build the new thing the same way.

- **Models** (Keystone lists): `features/keystone/models/` (registry in `index.ts`, schema in `schema.prisma`, migrations in `migrations/`). Patient, Encounter, Admission, Bed, MedicalOrder, LabResult, LabTest, Prescription, ClinicalDocument, PatientPayment, PatientRefund, InsuranceClaim, InventoryItem, Appointment. Every clinical record carries a facility, so a second site is a new Facility row, not a code change.
- **Workflows (all writes go through these, not through raw list mutations)**: `features/keystone/mutations/`, registered in `mutations/index.ts`.
  - booking and patient visit: `booking/`, `appointments/`, `scheduling/`, `intake/`
  - registration: `registration/`
  - encounters, admissions, orders, results, documents, vitals: `clinical/` and `operational/clinicalEvidenceWorkflows.ts`
  - beds and admissions: `clinical/controlledWorkflows.ts`, `operational/bedReservationWorkflows.ts`
  - patient bills, payments, refunds, claims: `payments/patientBillPayments.ts`, `operational/billingWorkflows.ts`
  - inventory: `operational/inventoryWorkflows.ts`; messages: `communications/`; export and retention: `operational/portabilityWorkflows.ts`, `retentionWorkflows.ts`
- **Episode rules** (what may still be written on an encounter): `clinical/episodePolicy.ts` (pure rules, tested in `features/keystone/lib/internal-origin.test.ts`) and `clinical/episodeFence.ts` (the guard every clinical write calls). A bed discharge does not close the encounter; closing the encounter does. A further admission needs a new encounter.
- **Staff screens**: `app/dashboard/(admin)/platform/<page>/page.tsx` is a thin wrapper; the screen, actions and queries live in `features/platform/<page>/` (`screens/`, `actions/`, `components/`). Worklist buttons: `features/platform/operations/components/WorkflowControls.tsx`. Copy `features/platform/lab-tests/` as the smallest complete example of a catalog page.
- **Patient site**: `features/storefront/` (book, pay, visit, account, intake).
- **Roles and access**: `features/keystone/access.ts`, `models/Role.ts`, `features/keystone/security/`. Nobody gets a screen or action without a role flag; add the flag to the Role model, then check it in the workflow.
- **Money**: payment providers sit behind an adapter in `features/integrations/payment/` (`stripe.ts`, `paypal.ts`, `manual.ts`). A new provider is a new file in that folder, registered in `index.ts`. Amounts are integer cents; the form field is dollars.
- **Security headers and origins**: never read `x-forwarded-host` or `x-forwarded-proto`. The request's own origin is the Host header plus `PUBLIC_APP_URL` (`features/keystone/security/graphqlSecurity.ts`).

## Run, check, migrate

- Needs a PostgreSQL `DATABASE_URL` and `SESSION_SECRET` (see README Setup). First administrator: the `bootstrapHospital` mutation.
- `npm run typecheck`, `npm run lint`, `npm run test:security` before every push. `npm run validate:static` runs the lot.
- Schema change: edit the model, then `npm run migrate:gen` against a scratch database, commit the new folder in `migrations/`. The build applies `prisma migrate deploy`. Never run migrations against live by hand.
- The `validate:*-runtime` scripts need a disposable local database and refuse anything else.

## Not built on purpose (add when a hospital asks)

Lab instrument interfaces, e-prescribing, HL7/FHIR feeds, insurer clearinghouse, multi-currency, payroll. The extension points are listed in `~/Code/Euler/state/backlog/openfront-hospital.md`: results, orders and prescriptions are recorded as externally reported facts, claims keep submission evidence, and integrations plug in through `features/keystone/mutations/operational/integrationWorkflows.ts`.
