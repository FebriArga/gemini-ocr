# Module 04 — Confidence & Validation

Maps to brief requirement #4. "Tandai field yang AI tidak yakin atau gagal dibaca."

## Goal

Make it obvious which fields the user must double-check. Two independent signals:

1. **Model confidence** — the 0..1 score returned per field by the vision LLM.
2. **Cross-field sanity checks** — deterministic rules run server-side after extraction.

## Confidence thresholds

| Range | Label | UI |
|---|---|---|
| 0.85 – 1.0 | "high" | no marker |
| 0.5 – 0.84 | "medium" | yellow border + ⚠ tooltip |
| 0 – 0.49 or null | "low" | red border + "needs review" pill |

Stored on each `extracted_fields` row as `confidence REAL` and `needs_review INTEGER` (boolean, derived at extraction time).

## Deterministic sanity checks (run after model returns)

| Check | If fails |
|---|---|
| `subtotal + tax ≈ total` (within 1% or 0.01) | Flag `total` with `validation_warning='math_mismatch'` |
| `sum(line_items.line_total) ≈ subtotal` | Flag the items table |
| `invoice_date` is in the future > 1 day | Flag `invoice_date` with `validation_warning='future_date'` |
| `currency` not ISO 4217 | Force `needs_review=true` |
| `total > 0` | If not, flag |
| All fields null or confidence==0 | Set `documents.status='needs_attention'`, banner: "We couldn't read this document. Was it a receipt?" |

## Schema impact

```sql
extracted_fields:
  confidence REAL,
  needs_review INTEGER NOT NULL DEFAULT 0,
  validation_warning TEXT  -- nullable; one of: math_mismatch, future_date, currency_invalid, ...
```

## Aggregate badge on list / review page

- `documents` view computes `needs_review_count` from `extracted_fields` and shows a badge: "3 fields need review".
- After user edits + saves, recompute and clear if all good.

## Document-level confidence

```
doc_confidence = avg(field.confidence) weighted by field importance:
  vendor 0.25, total 0.30, invoice_date 0.15, currency 0.10, items 0.20
```

Shown on review/list as a 0–100% bar.

## Non-goals

- Active learning / feedback loop into the model.
- Spell-check on vendor names.
