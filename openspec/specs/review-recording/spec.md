# Review Recording Specification

## Purpose

Record desired visual corrections and free-form comments as tab-bound Markdown notes while applying temporary local previews.

## Requirements

### Requirement: Durable local document lifecycle
The extension SHALL start recording on the first committed CSS edit or nonempty comment. One tab SHALL own at most one active recording. A recording SHALL continue across top-level navigation and reloads until stopped, completed by tab closure, or replaced by an explicitly started new note. Completed notes SHALL remain locally stored until deleted. Storage changes SHALL be serialized and storage failures SHALL preserve the last acknowledged content and report an error.

#### Scenario: Start from a meaningful change
- **WHEN** a property edit is committed or a nonempty comment is saved
- **THEN** an active note is created and subsequent edits in that tab update it

#### Scenario: Stop and continue
- **WHEN** the user stops a recording and later edits a property
- **THEN** the completed note remains available and a new active note starts

### Requirement: Context-aware corrections and comments
Each correction SHALL store its original computed value and available authored CSS expression, its target expression and element lookup evidence. Records SHALL remain separate by page, frame, viewport and document identity. Comments SHALL work independently from CSS edits and SHALL support replacing and clearing. Resetting the last correction SHALL preserve an active zero-count note.

#### Scenario: Preserve authored token intent
- **WHEN** the user edits one variable-backed property to another expression with the same current computed value
- **THEN** the authored target SHALL still be recorded as a correction

### Requirement: Temporary owned overrides
Committed corrections SHALL preview only in the owning frame. Reset and Before/After comparison SHALL affect only extension-owned declarations. A conflicting website style change SHALL remove the visual preview and retain the saved correction, while allowing a fresh edit. Resizing SHALL preserve current previews and keep viewport context identifiable.

#### Scenario: Website replaces an overridden style
- **WHEN** the website changes an inline declaration owned by a preview
- **THEN** the preview SHALL be cleared, the correction SHALL remain saved and the UI SHALL report the conflict

### Requirement: Safe replay after reload
When a recording is active and the inspector reopens after reload, the extension MAY replay saved corrections only when a selector uniquely resolves to an element with matching type and recorded text, and each original property baseline still matches. Missing elements SHALL be retried while the document mounts. Ambiguous or changed elements and incompatible values SHALL be skipped without deleting the note. Completed notes SHALL not be replayed.

#### Scenario: Changed page baseline
- **WHEN** a uniquely selected element's original property differs from the saved baseline
- **THEN** its correction is skipped and its note remains available for editing and export

### Requirement: Compact note cards
The panel SHALL show active and completed notes as cards with status, last-modified time, combined edit/comment count, copy, download, comparison and lifecycle actions appropriate to their state. The batch-copy action is currently hidden. Empty notes SHALL show a short empty-state message. Card updates SHALL preserve focus and open actions menus when the card remains present.

#### Scenario: No recorded corrections
- **WHEN** no active or completed notes exist
- **THEN** the panel shows “Your fix recordings will be stored here”

### Requirement: Markdown export
Copy and download SHALL serialize a consistent note snapshot as UTF-8 Markdown. Export SHALL preserve user comments, entered target expressions and original source/computed evidence, clearly identify the selected-element scope and provide implementation guidance. Export SHALL NOT stop active recording or change note timestamps.

#### Scenario: Export an active note
- **WHEN** the user copies or downloads a recording
- **THEN** the note remains active and its modification timestamp is unchanged

### Requirement: Before and After view
An accessible switch on the active card SHALL suspend or reapply its current previews across connected documents. Comparison SHALL not mutate the note or count. Selection and edit entry SHALL return to After before capturing a new baseline. Completed historical notes SHALL not claim a current live preview.

#### Scenario: Compare a live preview
- **WHEN** the user switches the active note to Before and then After
- **THEN** owned overrides are suspended and reapplied across connected documents without changing the note

## Boundaries

Review data is stored in Chrome local extension storage. The feature does not map page elements to source-code components or implement exported corrections in a repository.
