# Requirements: The Archive of the Forgotten

Requirements use EARS syntax. "The system" is the web application. Sections A to H and Search follow the product brief.

## Glossary
- Record: a unit of forgotten knowledge. Categories: Historical Discoveries, Science & Technology, Research, Lost Ideas, Forgotten Stories, Unsolved Mysteries, Inventions, Personal Discoveries, Other.
- Status: Lost, Discovered, Under Investigation, Restored, Archived.
- Relation types: Supports, Contradicts, Expands upon, Related to, Inspired by, Same subject, Requires further investigation.
- Mystery statuses: Unexplored, Investigating, Evidence Collected, Solved, Unresolved.
- Palette: #111116, #21172E, #E8DFC9, #8E78BA, #79C9C0, #B79A65, #9B98A6.

## A. Entrance
1. WHEN a visitor opens the application, THE system SHALL show an Entrance view with the archive name, a short statement of purpose, and one primary control to enter the archive.
2. WHEN the visitor activates the entrance control, THE system SHALL navigate to the Dashboard.
3. WHERE the user has `prefers-reduced-motion: reduce`, THE system SHALL disable decorative animation on the Entrance.

## B. Dashboard
1. THE Dashboard SHALL show total records and counts by status and by category.
2. THE Dashboard SHALL list the five most recently updated records and the mysteries that are not Solved.
3. WHILE the archive is empty, THE Dashboard SHALL show an empty state with actions to create a record or load sample data.

## C. Forgotten records
1. WHEN the user submits a valid record form, THE system SHALL store the record with a generated id and timestamps.
2. IF a required field (title, category, status) is empty, THEN THE system SHALL show an inline error and SHALL NOT save.
3. THE system SHALL let the user filter records by category, status, and tag.
4. WHEN the user chooses to delete a record, THE system SHALL ask for confirmation, and on confirmation SHALL also delete its relations.
5. THE system SHALL store sources as title plus optional https URL and note, and SHALL NOT fabricate sources.

## D. Resurrection Chamber
1. WHEN the user runs restoration on a record, THE system SHALL produce an analysis from local deterministic rules: missing fields, extracted keywords, related records by shared tags, and suggested research leads.
2. THE system SHALL label the output as local deterministic analysis and SHALL NOT describe it as AI.
3. WHEN the same record content is analysed twice, THE system SHALL produce identical output.
4. THE system SHALL NOT change record status automatically. The user may set status to Restored.

## E. Evidence Room
1. THE system SHALL render records as nodes and relations as labeled edges using one of the seven relation types.
2. IF a relation links a record to itself or to a missing record, THEN THE system SHALL reject it.
3. WHEN the user selects a node, THE system SHALL show its details and relations.
4. THE system SHALL provide a keyboard-navigable text list equivalent to the graph.

## F. Mystery Board
1. THE system SHALL show mysteries grouped by the five mystery statuses.
2. WHEN the user changes a mystery status, THE system SHALL persist it and SHALL NOT infer Solved automatically.
3. THE system SHALL let a mystery link to records as evidence.

## G. Vault
1. THE system SHALL let the user create collections of records.
2. WHEN the user exports, THE system SHALL download all data as versioned JSON.
3. WHEN the user imports, THE system SHALL validate the file, reject malformed data with a clear message, and ask whether to merge or replace.
4. THE system SHALL label sample data as sample and SHALL offer a single confirmed action to remove all of it.

## H. Journal
1. THE system SHALL let the user write dated entries and link them to records.
2. THE system SHALL show entries newest first and let the user edit or delete them (delete confirmed).

## Search
1. WHEN the user enters a query, THE system SHALL search records, mysteries, journal entries, and tags and show grouped results.
2. THE system SHALL rank title matches above body matches.
3. IF nothing matches, THEN THE system SHALL show a no-results message.

## Non-functional
1. Security: THE system SHALL render user text with `textContent` and SHALL NOT use `innerHTML` with untrusted strings.
2. Accessibility: THE system SHALL meet WCAG 2.2 AA, including landmarks, visible focus, keyboard operation, and reduced motion.
3. Persistence: THE system SHALL store data behind a storage adapter with a versioned schema and migrations.
4. Offline: THE system SHALL make no network requests at runtime.
5. Content: THE system SHALL NOT use em dashes in written content.
6. Integrity: Sample data SHALL carry `isSample: true` and verifiable sources.
