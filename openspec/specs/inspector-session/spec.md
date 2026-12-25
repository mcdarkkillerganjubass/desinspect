# Inspector Session Specification

## Purpose

Provide a locally installable, temporary inspection workspace on live web pages without changing their viewport layout or requiring publication to the Chrome Web Store.

## Requirements

### Requirement: Local extension activation
The extension SHALL use Manifest V3 and run unpacked from the repository without a build step or installed runtime dependencies. Clicking its toolbar action on a permitted page SHALL create one main-page inspector, initially in Use mode with Auto units and no selection.

#### Scenario: Start a session
- **WHEN** the user loads the unpacked extension and clicks its action on a permitted website
- **THEN** the floating panel is available in Use mode without starting a server
- **AND** the initial mode is Use and the initial unit setting is Auto

#### Scenario: Unsupported page
- **WHEN** initial script injection fails on a restricted page
- **THEN** the action displays a `!` badge and a title explaining that a regular website is required

### Requirement: Floating inspection panel
The inspector SHALL display a floating panel over the main page without reducing the website's viewport width. It SHALL support popover and native side-panel views. Popover height SHALL default to 75% of the viewport, subject to tokenized minimum and viewport clearance, and SHALL remain right-anchored when returning from the side panel. Settings SHALL remain inside viewport bounds and scroll when their content exceeds available height. Position and dimensions SHALL fit the viewport where possible.

#### Scenario: Move the panel
- **WHEN** the user drags the panel header
- **THEN** the panel moves and the website retains its viewport width
- **AND** movement is constrained to the viewport with an edge inset

### Requirement: Horizontal resizing
Both panel edges SHALL provide pointer and keyboard-accessible horizontal resize handles. The normal minimum width SHALL be 340px, reduced when the viewport is narrower. Resize SHALL preserve the opposite edge where possible, respect viewport bounds and update nested diagram radii. Handle arrow keys SHALL adjust width in 16px steps.

#### Scenario: Resize from the left
- **WHEN** the user drags the left edge 40px left from the initial width
- **THEN** the panel becomes 380px wide without resizing the website

### Requirement: Vertical resizing
The top and bottom panel edges SHALL provide pointer and keyboard-accessible vertical resize handles. The minimum height SHALL be 180px, reduced for shorter viewports. Resize SHALL preserve the opposite edge where possible and respect viewport bounds. Arrow Up and Arrow Down SHALL adjust height in 16px steps while property content scrolls independently.

#### Scenario: Resize vertically
- **WHEN** the user drags a vertical edge or presses an arrow key on its resize handle
- **THEN** the panel height changes while respecting viewport bounds and the opposite edge where possible

### Requirement: Bundled typography
The panel SHALL use bundled IBM Plex Mono at 13px with 120 percent line height by default. Numeric values, CSS/code text and measurement labels SHALL use IBM Plex Mono. Headings SHALL use IBM Plex Serif Medium (500); buttons and controls SHALL use IBM Plex Sans Regular (400) at 14px, retaining existing sizes and line heights. No inspector content SHALL use a font smaller than 11px. The font SHALL load locally without a runtime CDN request, including on host pages that block remote fonts; the packaged SIL OFL license SHALL be retained.

#### Scenario: Strict host font policy
- **WHEN** a page declares font-src 'none'
- **THEN** the inspector can load its bundled IBM Plex fonts from binary data supplied by the extension worker without granting the website font-resource access

### Requirement: Localized inspector interface
The inspector UI SHALL support English and Russian. On first use it SHALL choose Russian for a Russian system locale and English otherwise. The selected language SHALL persist across inspector reopen and synchronize with connected panels. UI text, accessible labels and toolbar titles SHALL follow the selected language while inspected values, CSS property names, tokens, comments, keyboard labels and Inspect brand label remain unchanged. The Inspect control SHALL retain its English label in both locales.

#### Scenario: Change and reopen the interface language
- **WHEN** a user selects Russian and reopens the inspector
- **THEN** the UI remains in Russian while CSS values and Inspect remain unchanged

#### Scenario: Detect system language
- **WHEN** no language preference has been saved on a Russian locale
- **THEN** the inspector opens in Russian

### Requirement: Persisted panel presentation
The user's popover or side-panel choice SHALL persist across close and reopen and browser restarts. A fresh activation SHALL start in Use mode. The Use/Inspect mode SHALL not be persisted between sessions. Popover SHALL occupy 75% of the viewport height within configured bounds.

#### Scenario: Reopen in the selected presentation
- **WHEN** the user closes and reopens the inspector after choosing Popover
- **THEN** the inspector opens in Popover and starts in Use mode

### Requirement: Empty-state onboarding
When no element is selected, the inspector SHALL show the Inspect shortcuts in a full-width table with descriptions on the left and left-aligned key tags in a shared column. Descriptions SHALL use remaining width and wrap when necessary. macOS SHALL show Return and Option while Windows SHALL show Enter and Alt. In Use mode, the empty state SHALL also explain how fix notes collect CSS edits and free-form comments until recording is stopped or a new note starts. The opening Use instruction SHALL be left-aligned and show the lowercase Inspect label with its start icon after the label.

#### Scenario: Narrow shortcut table
- **WHEN** the panel is too narrow for a shortcut description to fit on one line
- **THEN** the description wraps into available space and all key tags share a left-aligned column

#### Scenario: Use mode onboarding
- **WHEN** the inspector opens in Use mode with no selection
- **THEN** shortcuts and fix-note onboarding are visible
- **AND** the introductory instruction displays inspect with its start icon after the word

### Requirement: Segmented controls
Use and Inspect SHALL appear as an icon-only segmented control with accessible names and tooltips. A neighboring segmented unit control SHALL offer Auto, px, rem and em to its right. Selected segments SHALL expose aria-pressed state. Mode/unit activation SHALL remain usable while scrolling properties and preserve page focus through pointer-event interception.

#### Scenario: Controls remain pinned
- **WHEN** the properties area is scrolled to the bottom
- **THEN** both segmented controls and the selected-element row remain at their original positions

### Requirement: Inspect mode interception
In Inspect mode, the inspector SHALL highlight hovered elements and intercept pointer activation, context-menu, touch and drag-start events in injected documents. Its own panel controls SHALL remain usable. Event interception SHALL be documented as best-effort rather than a guarantee against earlier window handlers or browser-native behavior.

#### Scenario: Inspect a link
- **WHEN** the user clicks a link in an injected document in Inspect mode
- **THEN** the inspector selects the link and prevents its normal activation when the event reaches the inspector's capture handler

### Requirement: Use mode and state preservation
Use mode SHALL hide inspection overlays and allow normal page interaction. Switching between Use and Inspect SHALL retain connected selections and avoid deliberately transferring focus away from the page. Pointer activation of mode controls SHALL be intercepted before document-level outside-click handlers.

#### Scenario: Preserve a click-opened dropdown
- **WHEN** a focused page button has opened a dropdown that closes on blur or a document-level outside pointer click
- **AND** the user clicks the Inspect mode control
- **THEN** the trigger retains focus and that mode-control click does not close the dropdown
- **AND** inspection resumes without reloading the page

#### Scenario: Hover-dependent UI
- **WHEN** a menu closes because the pointer leaves its activation region on the way to the panel
- **THEN** the extension does not promise to keep that menu open or freeze the site's state

### Requirement: Session cleanup
Clicking the toolbar action again or the panel close control SHALL end the session across connected documents. Cleanup SHALL cancel rendering, disconnect observers, remove event/message listeners and overlays, and remove the local controller. Inspection preferences and selections SHALL NOT persist across a closed session or main-page reload.

#### Scenario: Close inspection
- **WHEN** the user closes the inspector
- **THEN** connected documents no longer contain its overlays or input interception handlers
- **AND** the next activation starts with the initial session settings

### Requirement: Local processing and explicit access
The extension SHALL inspect page data locally without sending page content to a server or recording analytics. Main-page access SHALL be initiated by the toolbar action through `activeTab`; additional host access SHALL use optional permissions as specified by iframe inspection.

#### Scenario: Inspect without external data processing
- **WHEN** an element's properties are displayed
- **THEN** DOM geometry, computed styles and available CSS sources are read in the browser and displayed without a network upload
