# Module 04 — Confidence & Validation — Tasks

> Source spec: [specs/04-confidence-validation.md](../specs/04-confidence-validation.md)
> Depends on: Module 02 (extractor produces confidences), Module 07 (schema columns exist), Module 03 (UI consumes flags).

## Assumptions
- Two signals: model confidence (0..1) and deterministic sanity checks.
- Thresholds: high ≥ 0.85; medium 0.5–0.84; low < 0.5 or null.
- Document-level confidence is a weighted average with weights from the spec.
- Sanity checks run server-side post-extraction, not client-side.

## Tasks

### T04.01 — Map model confidence into bucket + `needs_review` [P0]
**Description**: Pure function `bucketConfidence(c: number|null): { bucket: 'high'|'medium'|'low', needsReview: boolean }`. Persisted on each `extracted_fields` row at extraction time.
**Dependencies**: T07.x.
**Acceptance criteria**:
- [ ] Returns `low + needsReview=true` for null and for c < 0.5.
- [ ] Returns `medium + needsReview=false` for 0.5–0.84.
- [ ] Returns `high + needsReview=false` for ≥ 0.85.
- [ ] Unit tested at boundaries.

### T04.02 — Sanity-check engine [P0]
**Description**: Run after extraction. Implements the four rules from the spec:
1. `subtotal + tax ≈ total` (1% or 0.01 tolerance) → flag `total` with `math_mismatch`.
2. `sum(items.line_total) ≈ subtotal` → flag items table.
3. `invoice_date` > today + 1 day → flag `invoice_date` with `future_date`.
4. `currency` not ISO 4217 → force `needs_review=true` with `currency_invalid`.
5. `total ≤ 0` → flag.
6. All fields null OR all confidences 0 → set `documents.status='needs_attention'`.
**Dependencies**: T02.07.
**Acceptance criteria**:
- [ ] Each rule has a dedicated unit test (pass + fail case).
- [ ] Failing rules set the `validation_warning` column on the right row.
- [ ] When rule #6 triggers, `documents.status='needs_attention'` and a banner string is added to `documents.warnings`.

### T04.03 — Document-level confidence calc [P1]
**Description**: `docConfidence(fields, items): number` using weights vendor 0.25 / total 0.30 / invoice_date 0.15 / currency 0.10 / items 0.20 (mean of item-level confidences for the items component).
**Dependencies**: T04.01.
**Acceptance criteria**:
- [ ] Returns 0..1.
- [ ] Missing field contributes 0 to its weight.
- [ ] Persisted to `documents.doc_confidence` at extraction time.

### T04.04 — `needs_review_count` aggregate [P1]
**Description**: Recompute on document load and after every save. Used for the list-page badge.
**Dependencies**: T04.01.
**Acceptance criteria**:
- [ ] Query returns count of `extracted_fields` rows where `source='user' OR (source='ai' AND not overridden)` AND `needs_review=1`.
- [ ] After user edit, count decreases if user fixed the field.

### T04.05 — Document-confidence bar UI component [P1]
**Description**: Reusable Svelte component rendering 0–100% as a thin bar with color encoding (red < 50, amber 50–84, green ≥ 85).
**Dependencies**: T03.x, T05.x.
**Acceptance criteria**:
- [ ] Component used on review page header and on list rows.
- [ ] Colors match thresholds.
- [ ] `aria-valuenow` present for screen readers.

### T04.06 — "Needs attention" banner [P1]
**Description**: Banner on review page when `documents.status='needs_attention'` with copy from the spec: "We couldn't read this document. Was it a receipt?".
**Dependencies**: T03.01.
**Acceptance criteria**:
- [ ] Banner only shows for status `needs_attention`.
- [ ] Dismissable inline (not persisted).

## Edge cases
- Field present but `confidence=null` from model → treat as 0 (low).
- Float math near tolerance boundary (`subtotal + tax = total ± 0.011`) → fail safely; tolerance documented.
- `items` empty but `subtotal > 0` → do not flag (line items often missing on receipts).
- After user edits a flagged field, confidence is implicitly 1 (`source='user'` row).
- Aggregate count must include line-item-level warnings when items mismatch.

## Open questions
- Should `currency_invalid` block save in Module 03, or just warn? Spec says "force needs_review"; defaulting to warn-only.
- Should `doc_confidence` recompute after each user save? Default: yes.
