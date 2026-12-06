---
name: chrome-extension-popup-design
description: >-
  Design, redesign, and verify Chrome extension popups using the Vibink
  single-task hierarchy, joined entry-and-action controls, progressive
  disclosure, and a production state-review grid. Use when creating,
  redesigning, or testing a Chrome extension popup UI.
---

# Chrome Extension Popup Design & Verification

Apply this layout philosophy, interaction contract, and review workflow when
building or redesigning any Chrome extension popup.

## 1. Layout & Visual Hierarchy

- **One obvious job on open:** Put the primary input/action at the top with a
  visible `<label>`, followed immediately by one compact status/destination row.
  Drop uppercase card headings ("Quick Open", "Detected Tabs", "Settings").
- **No boxed cards:** Build hierarchy from a dark radial canvas, `16px` local
  gutters, `1px` subtle dividers (`#ffffff14`), transparent edge-to-edge action
  rows (`#ffffff0e` hover, `#ffffff1f` keyboard focus), and **one** solid
  primary button.
- **Fluid width:** Use `inline-size: 400px; max-inline-size: 100%;` and verify
  zero horizontal overflow (`scrollWidth <= clientWidth`) at both **400px** and
  **360px**.
- **Compact header:** Stack title (`20px/20px`, `letter-spacing: -0.025em`) and
  version (`12px/12px`) to the exact `32px` height of the icon mark. Anchor a
  `9-11px` status dot (with a `2px` canvas border and descriptive `aria-label`)
  to the mark. Put **Settings** in a `48px` icon button on the right.
- **Joined entry-and-action group:** Combine input (`min-inline-size: 0`), Paste
  icon button, and primary submit button inside one `1px` border (`6px` outer
  radius) sharing a `--field-background` focus fill.
- **Target sizing & motion:** Minimum `48px` interactive height (`52px` under
  `@media (pointer: coarse)`), subtle `2px` press shift on button text only
  (stable hit area), crisp `:focus-visible` states, and
  `@media (prefers-reduced-motion: reduce)` disabling transitions.

## 2. Progressive Disclosure & Zero Dead Space

- **Settings behind the header gear:** Keep configuration out of the default
  view. Pressing `Escape` closes Settings and restores focus to the Settings
  button.
- **Collapsed secondary disclosures:** Place tools/diagnostics and recent
  activity in edge-to-edge disclosure rows (`aria-expanded`, `aria-controls`).
  - Toggle `inert` on collapsed panels so keyboard Tab never enters hidden
    controls.
  - Animate with CSS Grid `grid-template-rows: 0fr` to `1fr` (`200ms`,
    `overflow: hidden` on inner wrapper) so scrollbars never flash during
    expansion.
- **Empty containers take 0px:** Hide empty feedback/output rows
  (`:empty { display: none; }`) so idle states have zero dead vertical space.

## 3. Interaction & Action Contract

- **Calm validation:** Keep the primary button disabled while input is empty or
  invalid; do not show noisy running error commentary while typing.
- **Safe Paste:** Paste trims surrounding whitespace and fills the input only
  (never auto-navigates). Guard with an `inputVersion` counter so late clipboard
  reads never overwrite newer typing.
- **Single submission:** Enter and primary button click invoke the same handler
  and guard against double-submit while in-flight.
- **Recover in place:** On failure, preserve the user's entered value and show
  one actionable recovery sentence in the inline feedback row.
- **Transient button confirmation:** For copy/save actions, swap the button's
  own label (`"Copied"`, `"Saved"`) for `1.8s`, then restore its contextual
  wording.

## 4. Verification Workflow

1. **Production State Review Grid:** Build a local dev preview page that loads
   the **real** `extension/popup.html`, `popup.css`, and `popup.js` with mocked
   `chrome.runtime` and `navigator.clipboard` across all key states (connected,
   multi-tab, fallback, blocked, open failure/recovery, settings, expanded tools,
   expanded activity with long synthetic values).
2. **Measure layout at 400px & 360px:** Assert `scrollWidth <= clientWidth` on
   every fixture and verify no scrollbar flashes while opening/closing
   disclosures.
3. **Automated contract checks:** Test parser/validation, accessible labels,
   `aria-expanded`, `inert`, `Escape` focus restoration, late-clipboard guard,
   and failure input preservation.
4. **Real Chrome toolbar check:** Verify native popup height, keyboard flow, and
   storage persistence in Chrome's actual action popup.
