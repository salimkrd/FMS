# Festival Management Platform — Master Plan and Codex Handoff

**Document purpose:** Single source of project context and instructions for Codex  
**Prepared:** 29 November 2026  
**Repository:** salimkrd/Fest-Management  
**Project type:** One shared, versioned application with a separate installation for each client

This document is a self-contained project handoff. It records decisions already made, the current Phase 0 state, target requirements, safety boundaries, a phased roadmap, and the first task Codex should perform. The linked repository files are useful evidence, but Codex must be able to begin from this document without retrieving the earlier ChatGPT conversation.

## 1. Handoff summary

Build a reusable Festival Management Platform from the existing INSPIRATH application. Each client receives an independent installation: its own Vercel project/deployment, Firebase project (Authentication, Firestore, and Storage), environment configuration, domain, administrator, and backup lifecycle. All clients use the same versioned source code. Branding and festival operations must both be configurable.

INSPIRATH is an existing production installation and compatibility baseline. Keep its data paths and document identities working. Do not introduce a multi-tenant SaaS design or a broad festivalId migration in v1. Configuration must be layered in without silently changing existing scores, grades, rankings, or historical results.

The project is deliberately staged. The current work is Phase 0: complete and verify an architecture audit. Do not begin feature implementation until Phase 0 findings are reviewed and the Phase 1 design is clear.

## 2. Product vision and goals

### Vision

Provide a dependable, configurable platform that organizers can use to run festivals and competitions without creating a separate code fork for every client. A client should be able to configure its festival identity and supported operating rules, then run its own isolated installation with predictable security, upgrades, recovery, and support.

### Goals

- Keep one maintainable, versioned codebase for all clients.
- Isolate every client's application data, accounts, files, credentials, domain, and deployment in its own Firebase and Vercel projects.
- Make supported branding and festival operations configurable through validated admin flows.
- Preserve INSPIRATH production behavior and historical data while the reusable platform is developed.
- Keep configuration versions and scoring inputs understandable and reproducible.
- Provide a safe installation setup lifecycle, client provisioning procedure, backup/restore process, and controlled release path.
- Make changes reviewable, evidence-based, and deployable one phase at a time.

### Non-goals for v1

- No multi-tenant SaaS control plane, shared cross-client database, tenant resolver, or central service that can read all clients' festival data.
- No blanket addition of festivalId fields, tenant-prefixed collection migration, or rewrite of existing root-level Firestore documents.
- No permanent per-client source-code forks for branding or rule differences.
- No automatic cross-client deployment or promotion to every Vercel project when one release is created.
- No silent conversion or recalculation of historical marks, grades, points ledgers, rankings, or championship results.
- No generic use of the existing INSPIRATH production reset utility as a new-client setup process.

A separate installation is the v1 isolation boundary. If a client later requires several independent festivals to operate simultaneously inside one installation, treat that as a new product and architecture decision. Do not solve it by quietly introducing festivalId tenancy.

## 3. Confirmed architecture decisions

1. **Separate installation per client.** Each client owns one Firebase project, one Vercel project/deployment, its own secrets and environment variables, and its own production domain.
2. **One shared codebase.** Client differences belong in validated configuration and supported feature options, not permanent code forks.
3. **Both customization areas are required.** Branding and festival configuration are independently customizable.
4. **INSPIRATH remains protected production.** Develop on isolated branches and validate against local emulators or an explicitly designated non-production installation. Production changes require a separate explicit instruction and controlled release process.
5. **No v1 multi-tenancy.** No shared tenant data plane, tenant resolver, or festivalId migration.
6. **Compatibility is a release requirement.** Preserve existing INSPIRATH collection paths, document IDs, security behavior, legacy scoring, and historical result meaning.
7. **Security controls stay fail-closed.** Existing Firebase Admin project checks and Workload Identity Federation restrictions are safeguards. New client support must add explicit per-installation configuration without weakening those controls.
8. **Setup must not erase data.** First-run setup is resumable and idempotent; provisioning and recovery are separate from destructive reset utilities.
9. **Phase 0 precedes implementation.** Verify the repository and audit assumptions before starting Phase 1.

## 4. Current project state

### Repository and production baseline

- Repository: **salimkrd/Fest-Management**
- The referenced conversation records PR #143 as merged, with merge commit **91f404d**. PR #144 uses that revision as its base.
- Production compatibility target: the existing INSPIRATH installation. Treat production as protected; do not assume that checking code or a successful preview authorizes production access or changes.

### Phase 0 pull request — verified 29 November 2026

- PR: [#144 — Phase 0 architecture audit and v1 platform contract](https://github.com/salimkrd/Fest-Management/pull/144)
- State: **open, draft, not merged**
- Base: **main**, commit **91f404d0b9f584d1aff75cdf8546cdfe953bd6d5**
- Audit branch: **platform-foundation/phase-0-architecture-audit**
- Branch head at verification: **dcd75924cff1b863ea40e755589c43900a0e37f6**
- The PR currently contains documentation only: the audit document, one changed file, two commits. Its description says no application code, Firebase rules/indexes, production environment variables, Firebase data, or deployments were changed.
- Audit document: **docs/platform/PHASE-0-ARCHITECTURE-AUDIT.md**. It is on the audit branch and records source inspection; local runtime and emulator verification remain outstanding.

PR state can change after this document is prepared. Before acting on PR #144, re-read its metadata and branch head. Do not merge it or change its draft status as part of the first task.

### Existing audit findings

The audit document reports these facts from source inspection. They are a starting point for verification, not a substitute for local evidence:

- Application: Next.js App Router, React 19, TypeScript, Tailwind CSS, Firebase Client SDK and Admin SDK, Vercel; Node.js 24.x is declared. Vitest and Firebase Emulator Suite support exist.
- Root-level Firestore collections include users, categories, teams, participants, competitions, registrations, stages, schedules, results, judgeAssignments, markEntries, greenRoomAssignments, pointsLedger, leaderboard, auditLogs, systemCounters, settings, and poster/gallery-related collections. Reads and writes are distributed across FestContext and server services; Firestore rules protect these paths.
- Firebase Auth users are mirrored under users/{uid}. Current roles are ADMIN, TEAM_MANAGER, JUDGE, GREEN_ROOM_STAFF, and PUBLIC. Team Manager claims include teamId; Judge claims include assignment scope. AuthService.verifySession verifies the Firebase ID token and checks the Firestore user record. Firestore and Storage rules also check role, active status, and team conditions.
- Public branding currently lives at settings/publicTheme. The existing schema includes festival/institution names, dates, logo, festival-name font, colors, typography, background/card styles, tagline, and hero text. FestivalSettingsModal, FestivalBrand, ThemeService, and FestContext already support parts of the workflow. The document is a singleton brand configuration, not a complete installation lifecycle.
- Competition records already store criteria, stage, category, type, performance mode, schedule, group size, and per-team entry limits. Competition setup is partly configurable.
- src/domain/scoring.ts contains a hardcoded SAHITHYOLSAV_POINTS_MATRIX and Sahithyolsav-specific grade boundaries. There is no complete versioned scoring profile.
- Client Firebase settings use NEXT_PUBLIC_FIREBASE_* environment variables. Firebase Admin initialization contains INSPIRATH/staging project constants, Vercel project identity, staging-only Workload Identity Federation restrictions, and production safety checks. .firebaserc identifies INSPIRATH production and demo emulator projects. README.md still documents older Sahithyolsav/INSPIRATH assumptions.
- scripts/resetProductionForNewFest.ts is pinned to the INSPIRATH production project and Storage bucket. It is destructive after strict confirmation and is not a client provisioning tool.
- services/backupMigrationService.ts currently covers only a subset of collections: categories, teams, competitions, stages, schedules, participants, and registrations. It is not a full installation backup.
- The production reset utility contains broader inventory and backup logic but is coupled to INSPIRATH and destructive reset behavior.
- Phase 0 source review is not complete until the local checkout, tests/emulator configuration, and relevant implementation paths have been checked and findings are tied to file paths and line numbers.

## 5. Target architecture and data boundaries

### Installation boundary

For each client, keep separate:

- Vercel project, deployment configuration, domain, and promotion controls.
- Firebase project for Auth, Firestore, and Storage.
- Environment variables and service credentials.
- Initial administrator and user directory.
- Festival configuration and branding documents.
- Backups, restore records, operational logs, and support ownership.

The application must never select a different client's Firebase project based on a request parameter. A client installation must not have credentials that can read another client's Firebase project. There is no shared cross-client user or festival data store in v1.

### Application and deployment

The shared application reads its Firebase client configuration from its own deployment environment. Public Firebase client identifiers may be exposed as intended by Firebase client applications; service credentials, tokens, private keys, and backup encryption keys must never be placed in client-visible variables or public configuration.

Firebase Admin initialization must validate the installation's expected project identity. Credential trust must be scoped to that installation. Keep production and staging/demo distinctions explicit. New client support must not make existing production checks optional or weaken WIF restrictions.

### Firestore compatibility

- Keep existing root-level collection paths and document IDs for the INSPIRATH installation.
- Do not add tenant prefixes or festivalId fields as a prerequisite for this architecture.
- Add new settings documents only after Phase 0 maps the current settings usage and rules.
- Validate configuration on trusted server paths before persisting or using it.
- Define a canonical editable source for each setting. If public pages need a safe subset, derive or update a public projection through a trusted, validated flow.
- Continue to enforce access using server authorization and Firestore rules. A hidden UI element is not a security boundary.
- Make schema changes additive and versioned where possible. Any required migration must be scoped, reversible where feasible, backed up, tested on a copy/emulator, and preserve old records.

### Storage

- Map current Firebase Storage paths, ownership semantics, read/write/delete behavior, and rules in Phase 0.
- Keep client assets in the client's Storage project. Store public logos or event graphics under intentionally public paths; keep private documents private.
- Validate content type, size, and file path/ownership on upload. No configuration field may make a private Storage path public by accident.
- Backup/restore coverage must include object paths, bytes, metadata, and integrity checks, not only Firestore references.

### Authentication and user boundary

- Firebase Auth is installation-local. An account in one client's Firebase project grants no identity or access in another.
- Verify tokens on server requests and check the authoritative user record and active status, as current AuthService behavior is reported to do.
- Treat custom claims as signed scope hints, not a replacement for authoritative server and rules checks. Keep claims synchronized safely when roles or assignment scopes change.
- Bootstrap the first administrator using a one-time guarded process with audit logging. Never expose an unauthenticated public admin-creation endpoint.
- Do not log tokens, credential material, password hashes, or full secrets.

### Proposed configuration documents

These are proposed v1 design targets, not existing implemented paths. Confirm against the full Phase 0 inventory before adopting them:

| Proposed document | Purpose and boundary |
| --- | --- |
| settings/installation | Admin-only lifecycle state, installation ID, configuration schema version, platform release version, and timestamps. No secrets. |
| settings/festivalProfile | Admin-only canonical identity and operational profile: institution/festival name, dates, locale/timezone, contact, venue, and other approved metadata. |
| settings/publicTheme | Preserve the existing path. Safe public projection of brand assets and public text. Never include secrets, private contacts, user data, or internal notes. |
| settings/festivalConfiguration | Admin-only supported categories/eligibility defaults, competition formats, group/entry rules, enabled modules, and other validated operating defaults. |
| settings/scoringProfile | Admin-only named, schema-versioned scoring/grade/award profile for new calculations. Record an immutable version/reference for any new event/calculation where needed for reproducibility. |

Avoid storing the same editable value in multiple documents without defining which document is canonical and how a trusted update produces dependent views. Configuration structure changes require explicit schema versioning and compatibility checks.

## 6. Configuration domains

The platform must support customization through bounded, typed settings. Phase 0 must determine which current code paths consume each setting and which are safe to make configurable.

### Branding

Support the existing brand concepts: institution and festival name, festival dates, logo, supported font choices, color palette, typography and visual styles, tagline, and hero text. Include page title/metadata and the client's own production domain where applicable. Validate colors, font allowlists, image types, size limits, and public visibility.

### Festival operations

Support configuration for categories and eligibility, team/house structure, competition types and performance modes, group size and entry limits, stages, judging criteria, schedule defaults, award/grade rules, podium or championship behavior, and public-facing modules where these concepts are present in the app.

Do not invent rulebook semantics. Preserve the existing INSPIRATH/Sahithyolsav defaults as a named legacy configuration, then make genuinely supported choices explicit and validated.

### Modules and feature availability

Use a typed allowlist of modules and options. A module being disabled may hide its navigation or prevent its workflow from being started, but authorization must still be enforced by server code and Firebase rules. Define behavior for existing records when a module is disabled; do not delete or hide data in a way that breaks auditability.

### Locale and dates

Store date/time values consistently and display them in the configured festival timezone. Validate start/end relationships and prevent invalid setup states. The supported locale set and date conventions must be explicit rather than inferred from a client's browser.

## 7. Scoring compatibility contract

Scoring is a high-risk compatibility area.

- Preserve the existing SAHITHYOLSAV_POINTS_MATRIX and Sahithyolsav grade boundaries as a named legacy preset with the same outputs.
- Introduce typed, validated, versioned scoring profiles only after Phase 0 maps every scorer, grade, rank, tie, award, ledger, leaderboard, and championship consumer.
- Keep the existing INSPIRATH scoring behavior unchanged when it uses the legacy preset.
- Do not silently recalculate historical markEntries, results, pointsLedger, leaderboard state, grades, or championship outcomes after configuration changes.
- New scoring profiles must express the supported dimensions found in the code and confirmed rulebooks: criteria/weights or point rules, grade boundaries, ranking and ties, awards, eligibility, and championship aggregation as applicable. Do not assume every client uses the same formula.
- Make each new result reproducible against the scoring profile revision used to calculate it. For existing records without a profile revision, preserve current interpretation and define an explicit fallback rather than rewriting them.
- Keep calculation logic deterministic and testable. Compare new legacy-profile outputs against the current implementation across representative cases before switching consumers.
- Any difference in historical outcomes is a blocker requiring an explicit product decision, migration plan, and review.

## 8. Role and security model

The current role names are reported by the audit. The intended boundaries below are minimum access expectations; Phase 0 must confirm exact existing permissions and setup must preserve or strengthen them.

| Role | Expected access boundary |
| --- | --- |
| ADMIN | Installation settings, user/role administration, festival configuration, scoring setup, operational controls, and authorized data workflows. Privileged actions are authenticated, server-validated, and audited. |
| TEAM_MANAGER | Own team scope, authorized participants and registrations. Cannot administer the installation, other teams, judges, marks, or scoring configuration. |
| JUDGE | Only assigned competitions/stages and the mark-entry workflow permitted by current rules. Cannot alter installation configuration or unrelated results. |
| GREEN_ROOM_STAFF | Only assigned operational information and actions needed for green-room workflow. No general admin or scoring authority. |
| PUBLIC | Only explicitly published public branding, schedule, and result views. Read-only; unpublished or personal data remains private. |

Security requirements:

- Keep server authorization, Firestore rules, and Storage rules aligned. Test allowed and denied cases in the Firebase Emulator Suite.
- Enforce active-user checks and scoped access on every relevant server route and direct Firebase access path.
- Validate all client-supplied role, team, judge, competition, and document identifiers against trusted records.
- Keep a tamper-evident or access-controlled audit record for privileged configuration, role changes, result publication, backup, and restore actions.
- Public configuration is an allowlisted projection. Never make all settings public for convenience.
- Do not weaken security rules to make a new setup flow or client deployment work. Document a replacement control and tests for every security change.

## 9. New installation setup lifecycle

Use a resumable, idempotent lifecycle. The audit proposes:

**UNINITIALIZED → INSTALLATION_VERIFIED → PROFILE_CONFIGURED → FESTIVAL_CONFIGURED → ADMIN_READY → ACTIVE**

Requirements:

- An admin-only setup wizard validates the Firebase/Vercel installation identity before writing client settings.
- Persist progress after each valid step so an interrupted setup resumes safely.
- Validate branding, timezone/dates, category and competition defaults, modules, and scoring profile before activation.
- Bootstrap and verify the initial Chief Admin using a one-time guarded flow. Confirm whether “Chief Admin” needs a distinct role or is represented by the existing ADMIN role before implementation.
- Normal festival operations remain unavailable until required setup and an active administrator are verified.
- The wizard must not clear, reset, or overwrite existing data. It must recognize an already active installation and refuse to re-enter initial setup accidentally.
- Setup retries must be idempotent. Write audit events for activation and privileged changes.
- Require an explicit, validated transition to ACTIVE. Invalid or partial configuration must fail closed with an actionable admin message.

## 10. Client provisioning and onboarding

A client onboarding runbook and safe tooling should eventually cover:

1. Create a distinct Firebase project and configure Auth, Firestore, Storage, rules, indexes, and required APIs.
2. Create a distinct Vercel project connected to the shared repository and the intended release branch/tag.
3. Set and validate environment variables for that installation without copying production credentials or printing secret values.
4. Configure scoped Firebase Admin credentials/WIF for the correct project and verify project identity before any server-side operation.
5. Deploy rules and indexes through reviewed, versioned changes; validate the public domain and TLS.
6. Run the installation wizard, create the first administrator, and review branding, festival settings, roles, and scoring profile.
7. Run a non-production smoke test for authentication, team scope, judging, green-room operations, scoring, publication, and file access.
8. Take and verify a backup before the client begins live operation.
9. Record client installation ID, application release, config schema version, domain, support owner, backup location/policy, and rollback procedure in a secure operations inventory. Do not store secret values in the repository or this document.

Before client #2 is onboarded, prove that the workflow can create a clean, isolated installation without changing INSPIRATH.

## 11. Backup, restore, and recovery

Current backup coverage is incomplete and coupled reset tooling is unsafe as a generic solution. A full client onboarding or commercial-readiness claim is blocked until a non-destructive recovery path exists.

### Required backup scope

- All Firestore collections, nested subcollections, and relevant metadata needed to restore application behavior.
- Firebase Storage objects, paths, bytes, and metadata, with checksums or an equivalent integrity verification.
- Auth user inventory and required identity/role/claim information. Handle authentication exports as sensitive material; password credentials may not be portable. Define account reactivation or forced password-reset/invitation behavior.
- Installation/festival/scoring configuration and the release/schema versions needed to interpret it.
- Backup time, source installation identity, tool version, result counts, validation results, and audit record.

### Required restore safeguards

- Client-scoped encrypted storage with access controls, retention policy, and an auditable restore history.
- Dry-run mode that verifies target identity and reports planned writes, counts, and conflicts.
- Integrity checks before and after restore, followed by role-aware application smoke checks.
- Explicit source and target installation confirmation. Never infer a restore target from a mutable environment value alone.
- No destructive overwrite by default. A restore that can overwrite or delete live data requires an approved recovery procedure, a pre-restore snapshot, and a tested rollback path.
- Restore must not create cross-client data access or grant roles unexpectedly.
- Keep resetProductionForNewFest.ts isolated to its documented INSPIRATH-only purpose. Do not adapt it into general provisioning or run it during audit.

## 12. Release, upgrade, and rollback strategy

- Tag and document shared application releases. Record the compatible configuration schema range for each release.
- Assign each client's Vercel project to a controlled release promotion process. A code release must not imply deployment to all client projects.
- Validate changes with unit tests, type/lint/build checks as configured, Firebase Auth/Firestore/Storage emulator checks, and a fresh installation test before promotion.
- Promote in a controlled sequence: local/emulator, designated non-production installation, an explicitly selected client deployment, then other clients when approved.
- Verify Vercel project/branch behavior and deployment targets before enabling automation. Guard against accidental links between the audit branch and production aliases.
- Prefer additive configuration and reversible changes. For any schema migration, document preconditions, backup point, rollback behavior, and compatibility with both old and new application versions.
- Keep the previous known-good release available. Define code rollback separately from data/configuration rollback; rolling back app code must not silently roll back user data or recompute results.
- A release is not complete until deployment identity, health, critical workflows, and compatibility are checked for the specific client being promoted.

## 13. Development phases and acceptance criteria

### Phase 0 — Architecture audit and v1 platform contract (current)

**Deliverables**

- Complete the local source and architecture verification started in PR #144.
- Map every Firestore collection, subcollection, reader/writer, security rule, server/API route, and relevant data flow.
- Trace Firebase Client/Admin initialization, environment variable names (never values), hardcoded project IDs, credential fallbacks, Vercel identity, and WIF constraints.
- Map routes and workflows for ADMIN, TEAM_MANAGER, JUDGE, GREEN_ROOM_STAFF, and PUBLIC.
- Inventory Storage paths and rule behavior.
- Trace all festival-specific scoring, grade, ranking, tie, eligibility, championship, branding, category, module, and seed assumptions.
- Inspect backup/export/import/reset/migration scripts and document exact coverage and risk.
- Classify each project identity/value as production safety control, INSPIRATH-specific operational setting, demo/test setting, or removable legacy.
- Produce a Phase 1 sequence, compatibility risk register, environment requirement list without secret values, and test plan.

**Acceptance criteria**

- Findings cite actual repository file paths and line numbers.
- The local audit distinguishes confirmed facts from unresolved questions and source-level assumptions.
- Local runtime/emulator checks are run only if their target and side effects are demonstrably isolated; exact commands and results are reported. If safe isolation cannot be established, document the limitation rather than connecting to production.
- INSPIRATH data, rules, indexes, production environment, and deployments remain untouched.
- No application implementation begins in this phase. PR #144 remains draft/open unless the user separately directs a change.

### Phase 1 — Platform-safe configuration foundation

**Deliverables**

- Typed schemas and server-side validators for installation, festival profile, festival operations, theme projection, modules, and scoring profiles.
- Explicit installation identity and platform/config schema version handling.
- A compatibility reader/writer strategy that preserves settings/publicTheme and existing INSPIRATH values.
- A legacy scoring preset and a consumer-by-consumer migration plan.
- Safe configuration defaults and validation errors that administrators can act on.

**Acceptance criteria**

- Existing INSPIRATH brand and legacy scoring outputs match the pre-change baseline in regression tests.
- Invalid configuration cannot be saved or used in calculations.
- Public data contains only the approved public projection.
- Existing root collection paths and document IDs remain usable; no blanket festivalId migration is introduced.
- Security checks remain equal or stronger, with emulator evidence for allowed and denied cases.
- No historical result, mark, grade, or ledger entry is recalculated by changing a profile.

### Phase 2 — New-installation setup wizard

**Deliverables**

- Admin-only, resumable setup for installation verification, festival profile, branding, categories/teams/competition defaults, module choices, scoring profile, and initial administrator.
- Safe, auditable activation lifecycle with idempotent retries.
- Clear setup health and completion status.

**Acceptance criteria**

- A fresh emulator or isolated non-production installation can be set up from the initial state and resumed after interruption.
- An active installation cannot accidentally return to initial setup or lose existing data.
- A non-admin cannot use setup or bootstrap another administrator.
- Invalid values and mismatched project identity block activation.
- The legacy INSPIRATH setup and publicTheme remain functional.

### Phase 3 — Per-client provisioning and release operations

**Deliverables**

- Repeatable Firebase/Vercel/environment setup documentation and validation checks.
- Per-installation credential policy and project identity verification.
- Reviewed rules/indexes deployment process, domain checklist, health checks, and staged release promotion procedure.
- A clean second client installation demonstrating separation from INSPIRATH.

**Acceptance criteria**

- Client #2 runs from the shared versioned codebase with its own Firebase and Vercel projects.
- Automated checks show no cross-project credentials or reads.
- Provisioning has no dependency on destructive production reset scripts.
- Deployment promotion targets only the explicitly selected client.
- Release/config schema compatibility and rollback are documented and exercised on non-production.

### Phase 4 — Portability and operations

**Deliverables**

- Full client-scoped backup and restore for Firestore, Storage, and required Auth identity/role data.
- Dry-run, integrity verification, audit trail, retention guidance, and restore runbook.
- Installation health, release/schema compatibility report, and client handover/support records.

**Acceptance criteria**

- A backup from an isolated test installation restores into a designated isolated target and passes integrity and role/workflow checks.
- Restore preview identifies target, counts, conflicts, and any unsupported Auth credential behavior before writes.
- No restore tool can silently target or overwrite INSPIRATH production.
- Backup data and credentials are protected and kept out of source control.

### Phase 5 — Client acceptance and commercial readiness

**Deliverables**

- End-to-end client acceptance checklist and supported configuration catalog.
- Fresh-install simulated festival covering setup, users, team manager, judges, green room, marks, scores, grades, rankings, publication, exports, and media/storage paths supported by the app.
- Operational policies for release cadence, support, backup retention, incident recovery, and upgrades.
- Clear limits for supported customization versus custom development.

**Acceptance criteria**

- A full simulated festival completes on a fresh isolated installation without production access.
- Role and data isolation tests cover allowed and denied workflows.
- Legacy INSPIRATH compatibility is demonstrated on a production-like copy or emulator dataset.
- Backup/restore, release promotion, and rollback are proven on non-production.
- No unresolved critical security, data-loss, scoring compatibility, or cross-client isolation issue remains.

## 14. Testing and evidence strategy

Test each layer at the scope where its failure would occur:

- **Unit:** schema validation, config version compatibility, date/rule validation, scoring calculations, grade/rank/tie behavior.
- **Compatibility:** golden cases captured from current INSPIRATH scoring and branding behavior; legacy profile outputs must remain identical.
- **Firebase Emulator Suite:** Auth, Firestore rules, Storage rules, role scopes, installation setup transitions, and denied access cases.
- **Integration:** server routes, Admin SDK project identity checks, setup, configuration writes, public projection, result publication, and backup manifest generation.
- **Workflow:** full festival simulation and a clean second installation using the supported configuration options.
- **Recovery:** backup completeness, checksums, dry-run conflict report, restore into an isolated target, and post-restore role/workflow validation.
- **Release:** build/type/lint checks as configured, deployment target verification, schema compatibility, smoke checks, and rollback rehearsal on non-production.

Every Codex report must state which checks were actually run, the environment used, and the outcome. Never report a test as passing unless it was executed and its output supports that claim. Never use production credentials or production data as test fixtures. Inspect scripts before running them; do not run reset, seed, migration, import, or destructive commands without an explicit safety review and user instruction.

## 15. Operational safeguards and stop conditions

- Treat production Firebase, Storage, Auth, Vercel environment settings, domains, and deployments as protected.
- In Phase 0, do not connect to production Firebase, change production variables, modify Firebase rules/indexes, deploy, merge PRs, or alter production data.
- Do not open or print environment secret values. It is acceptable to document variable names and whether a setting is required.
- Do not weaken project identity checks, WIF restrictions, authentication requirements, or rules to make a new client work.
- Never add festivalId tenancy or change collection paths without a new explicit architecture review.
- Never run the INSPIRATH production reset script as an onboarding, audit, or backup tool.
- Do not run data migrations or bulk rewrites without a reviewed plan, isolated rehearsal, verified backup, and explicit user authorization.
- Stop and report evidence if actual repository behavior contradicts this plan, a test points at production, the PR branch/state differs, or required credentials/permissions are unclear. Do not improvise a production workaround.

## 16. Codex working instructions

1. Treat this file as the controlling handoff for project intent and v1 decisions. Treat repository code and PR #144 as evidence to verify, not as permission to change production.
2. Begin with the first task below. Do not skip ahead to Phase 1 implementation.
3. Work in the existing repository and preserve the current branch/PR workflow. Before changing branches, inspect uncommitted work and the live PR state.
4. Make the smallest reviewable change that satisfies an approved phase. Keep configuration, UI, rules, and migrations separate enough to review safely.
5. Before any implementation, state the proposed files and compatibility/security effects. Ask for clarification only when a real product or safety decision is unresolved; continue independent read-only work meanwhile.
6. Do not merge, deploy, change PR status, touch production, or perform destructive data operations unless the user specifically requests that operation.
7. Keep code, configuration schemas, Firebase rules, and docs consistent. Add or update tests with implementation changes, but report only checks actually executed.
8. Keep secrets out of code, logs, chat, reports, screenshots, and backups that are not approved for secret storage.
9. Explain progress and findings in plain language with file/line evidence. If the user communicates in Malayalam, respond in Malayalam where practical. Use concise status updates and distinguish confirmed findings from assumptions.
10. At each phase boundary, summarize deliverables, test evidence, remaining risks, and the next concrete task. Do not silently advance to the next phase.

## 17. First task for Codex — finish Phase 0 verification only

**Objective:** Complete a read-only local verification of PR #144's Phase 0 audit and prepare an evidence-based Phase 0 verification report plus the exact recommended Phase 1 sequence.

### Steps

1. Confirm the repository is salimkrd/Fest-Management. Inspect the working tree before switching branches or touching files.
2. Re-read live PR #144 metadata. Confirm it remains open/draft, identify the current base/head commits, and continue from platform-foundation/phase-0-architecture-audit if that is still the correct state.
3. Read docs/platform/PHASE-0-ARCHITECTURE-AUDIT.md in full.
4. Inspect the local repository and verify its findings: Firestore paths/readers/writers/rules/routes; Auth and role checks; Firebase Client/Admin initialization and environment variable names; Storage paths/rules; scoring, grades, ties, rankings, eligibility, and championship logic; branding/configuration; scripts for backup/restore/reset/seed/migration; deployment assumptions and WIF protections.
5. Record precise file paths and line numbers, classify each finding as confirmed, disproven, or unresolved, and add newly discovered compatibility and security risks.
6. Inspect the existing tests and emulator setup. Run a check only if the command and target are demonstrably local/emulator/non-production and its side effects are safe. If not, report what prevented a safe check. Do not read secret values.
7. Deliver a detailed Phase 0 verification report and a sequenced Phase 1 proposal. Include actual commands and results for any checks run. Do not implement Phase 1 or change application code, Firebase rules/indexes, environment variables, production data, or deployment state.
8. Leave PR #144 open and draft. Do not merge it, deploy anything, or make production changes.

### First-task completion definition

The report has an evidence-backed answer for every Phase 0 acceptance criterion in Section 13, lists unresolved questions without guessing, and proposes a safe, incremental Phase 1 implementation order. The first task ends at that report; implementation proceeds only as a later, separately reviewed phase.

## 18. Questions to resolve after the audit

These questions do not block the read-only Phase 0 audit. Record evidence and propose options, then ask the user before making architecture or business-rule choices:

- Does one installation serve one festival edition at a time, or must a client keep multiple editions active concurrently?
- Is “Chief Admin” a distinct role or a setup label for the existing ADMIN role?
- Which exact scoring, grade, tie, award, championship, and eligibility variations must v1 support? Obtain authoritative rulebooks before encoding semantics.
- Which modules should be configurable, and what should happen to their existing records when disabled?
- What backup retention, recovery point, recovery time, and operational ownership does the user require?
- Which clients/projects are designated for non-production validation, and who approves each client release?
- What languages/locales must the user-facing setup and public pages support?

Do not invent answers to these questions. Keep the v1 isolation, shared-codebase, INSPIRATH compatibility, and no-festivalId decisions in force unless the user explicitly revises them.

## 19. Completion standard for the platform

The Festival Management Platform is ready for client use when an authorized operator can provision a fully separate client installation from the shared versioned codebase, configure both its identity and supported festival rules, operate all supported roles securely, preserve reproducible scoring and historical records, create and restore verified backups, and receive controlled compatible releases—while INSPIRATH remains stable and isolated from every other client.

