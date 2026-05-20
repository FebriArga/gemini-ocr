# Module 03 — Review & Correction — Tasks

> Source spec: [specs/03-review-correction.md](../specs/03-review-correction.md)
> Depends on: Module 02 (extractor must have populated fields), Module 07 (schema), Module 08 (PATCH API), Module 09 (R2 file viewer).

## Assumptions
- Two-pane layout: viewer on the left, form on the right.
- Field-level diff UI is out of scope; "Reset to AI" button restores the `source='ai'` row.
- Save replaces `line_items` wholesale.
- No multi-user concurrent editing.

## Tasks

### T03.01 — Route + SSR loader for `/review/[id]` [P0]
**Description**: `+page.server.ts` fetches `documents`, `extracted_fields` (both ai + user merged with user winning), `line_items`, and a short-lived file URL. 404 if document missing or not owned by user.
**Dependencies**: T07.x, T10.x.
**Acceptance criteria**:
- [ ] Authed user sees form pre-filled with latest values.
- [ ] Unauthed user redirected to `/login`.
- [ ] Wrong-owner request returns 404 (not 403, to avoid leaking existence).

### T03.02 — Document viewer (image + PDF) [P0]
**Description**: Left pane component that renders image with zoom/pan, or PDF with page selector using `pdf.js`.
**Dependencies**: T01.05.
**Acceptance criteria**:
- [ ] Image zoom in/out + pinch on touch.
- [ ] Multi-page PDF shows page selector and renders the chosen page.
- [ ] Source is the signed/proxied URL from the loader.

### T03.03 — Header fields form [P0]
**Description**: Right pane form for vendor, invoice_date, currency, subtotal, tax, total. Use Zod for client + server validation (shared schema).
**Dependencies**: T02.01.
**Acceptance criteria**:
- [ ] All fields editable; numeric inputs accept locale-formatted entry but submit canonical decimal.
- [ ] Date is `<input type="date">`.
- [ ] Currency is searchable `<select>` with ISO 4217 list.
- [ ] Validation errors render inline.

### T03.04 — Line items editable table [P0]
**Description**: Table with columns description, qty, unit_price, line_total. Add row / delete row. Preserve order.
**Dependencies**: T03.03.
**Acceptance criteria**:
- [ ] Add row appends a blank row.
- [ ] Delete row removes only that row.
- [ ] Reorder not required in MVP.
- [ ] Empty items array allowed.

### T03.05 — Confidence-driven affordances [P0]
**Description**: Apply yellow border + ⚠ tooltip when `confidence < 0.7`; red border + "needs review" pill when `confidence < 0.5` or value is null. Edited fields show "edited" badge and clear warnings.
**Dependencies**: T04.x (data already flagged).
**Acceptance criteria**:
- [ ] Visual states match spec thresholds.
- [ ] Edit clears the warning state for that field.

### T03.06 — Dirty tracking + save button [P0]
**Description**: Save disabled until any field changes. `beforeunload` warns on unsaved navigation.
**Dependencies**: T03.03, T03.04.
**Acceptance criteria**:
- [ ] Save disabled on initial render.
- [ ] Save enables after any edit.
- [ ] Browser shows native confirmation on tab close with unsaved edits.

### T03.07 — PATCH submit + server update [P0]
**Description**: `PATCH /api/documents/:id` with the full form payload. Server validates (shared Zod), upserts `extracted_fields` with `source='user'`, replaces `line_items`, sets `status='reviewed'`, `reviewed_at`.
**Dependencies**: T08.x.
**Acceptance criteria**:
- [ ] 200 returns the canonical document + fields + items.
- [ ] 422 with `issues` array on Zod failure.
- [ ] After save, navigating back to the page shows persisted values.

### T03.08 — Reset to AI button [P1]
**Description**: Restores the form to the `source='ai'` values without saving. Does not delete the user row from DB until next save.
**Dependencies**: T03.07.
**Acceptance criteria**:
- [ ] Click loads AI snapshot into form; dirty state re-evaluated.
- [ ] Save after reset writes the AI values back as `source='user'`.

### T03.09 — Accessibility pass [P2]
**Description**: Labels with `for`/`id`, tooltips via `aria-describedby`, logical tab order.
**Dependencies**: T03.03–T03.05.
**Acceptance criteria**:
- [ ] Axe / Lighthouse a11y score ≥ 90 on the review page.
- [ ] Keyboard-only flow can edit and save the form.

## Edge cases
- Document with zero line items → table renders with "no items" state and an Add Row button.
- All AI confidences high → no warning UI shown.
- User sets `total` to non-numeric → blocked client-side and server-side.
- User edits a field then resets to AI → unsaved badge clears.
- Concurrent edit from another tab → server `updated_at` mismatch returns 409 (handled in T12.x).

## Open questions
- Should the line-item subtotal auto-recompute when qty/unit_price change? Spec does not specify; defaulting to no (manual).
- Should we expose `raw_model_response` to the user (e.g., behind a "show raw" toggle)? Default: no.
