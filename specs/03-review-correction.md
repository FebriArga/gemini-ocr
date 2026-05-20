# Module 03 — Review & Correction

Maps to brief requirement #3. "OCR is never 100% accurate" — this screen is the human-in-the-loop.

## Goal

Show a 2-pane review screen: original document on the left, editable form on the right. User can fix any field, then save.

## Route

`/review/[document_id]`  — SSR loader fetches document + extracted fields + line items.

## Layout

```
+----------------------------------+--------------------------------+
| [original image / PDF viewer]    | Header                         |
|  - zoom + pan                    | - vendor       [input]  ⚠     |
|  - page selector if multi-page   | - invoice_date [date]          |
|                                  | - currency     [select]        |
|                                  | - subtotal     [number]        |
|                                  | - tax          [number]        |
|                                  | - total        [number]  ⚠     |
|                                  |                                |
|                                  | Line items (editable table)    |
|                                  |  desc | qty | unit | total | x |
|                                  |  ...                           |
|                                  |  [+ add row]                   |
|                                  |                                |
|                                  | [Reset to AI]  [Save]          |
+----------------------------------+--------------------------------+
```

## Field affordances

- **Low confidence (<0.7)**: yellow border + ⚠ icon + tooltip "AI was unsure".
- **Missing (null)**: red border + placeholder "AI couldn't read this".
- **Edited by user**: small "edited" badge, replaces the warning icon.
- All numeric inputs accept locale-friendly entry but store canonical decimal.
- Date is a native `<input type="date">`.
- Currency is a searchable `<select>` (top 10 most-used + full ISO 4217).

## State

- Form state in Svelte stores (or `superforms` if time permits).
- Dirty tracking — "Save" disabled until something changed; navigating away with unsaved changes triggers `beforeunload`.

## Save contract

```ts
PATCH /api/documents/:id
Body: {
  vendor, invoice_date, currency, subtotal, tax, total,
  items: [{ id?, description, qty, unit_price, line_total }, ...]
}
Resp 200: { document_id, status: 'reviewed', updated_at }
Resp 422: { error: 'validation', issues: [...] }
```

Server validates with the same Zod schema used client-side, then:
1. `UPDATE documents SET status='reviewed', reviewed_at=NOW()`
2. Upsert each field into `extracted_fields` with `source='user'` so we keep an audit trail vs the original `source='ai'` row.
3. Replace `line_items` with the submitted set (delete + insert, simple).

## Audit / undo

- `extracted_fields` keeps both `source='ai'` (original) and `source='user'` (latest edit). Lets us show a "Reset to AI" button without losing data.
- No full version history in MVP — `source='user'` row is overwritten on each save.

## Accessibility

- Labels associated with inputs via `for`/`id`.
- Confidence warnings have `aria-describedby` pointing at the tooltip.
- Keyboard: Tab order follows visual order; Enter in a numeric field moves to next.

## Non-goals

- Field-level diff UI ("AI said X, you said Y").
- Multi-user concurrent editing.
