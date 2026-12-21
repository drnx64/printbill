# **≡ CHANGELOG**

---

## [ v0.0.9g ]

**⬩ perf**

- debounce settings/indexeddb persistence to one write per update burst instead of 13 writes per preview
- rebuild invoice line items only when item data changes and mount rows with a document fragment
- measure total column widths in one layout pass instead of per cell

**⬩ why**

- editing pages/copies or pricing triggered repeated full invoice rerenders and storage write storms, causing jank on large orders

**⬩ test**

- node --check on modified js files
- open invoice, edit pages/copies and pricing, confirm preview and totals still update and draft restores after reload

---

## [ v0.0.8d ]

**⬩ why**

- users moving to another browser had to re-enter shop info, pricing matrices, discount tiers and toggles by hand.

**⬩ test**

- open the settings drawer, click export settings (json), then import settings (json) with that file - drawer fields, pricing matrix and invoice totals update; feeding a non-printbill json is rejected with an error toast.

---

## [ v0.0.8c ]

---

## [ v0.0.8b ]

---

## [ v0.0.8a ]

---

## [ v0.0.8 ]

---

## [ v0.0.7g ]

---

## [ v0.0.7f ]

---

## [ v0.0.7e ]

---

## [ v0.0.7d ]

---

## [ v0.0.7c ]

---

## [ v0.0.7b ]

---

## [ v0.0.7a ]

---

## [ v0.0.7 ]

**⬩ whats new**

- move progress bars from file upload to order placement
- remove progress bar from file upload in js/core/files.js
- relocate progress bar html to processing-overlay in index.html
- implement progress tracking in placeorder function in js/core/invoice.js
- update ui helpers in js/components/ui.js to handle spinner visibility
- bump version to 1.0.1

---

## [ v0.0.6b ]

---

## [ v0.0.6a ]

---

## [ v0.0.6 ]

**⬩ whats new**

- parallel processing, progress bars, and indexeddb migration v1.18.0

---

## [ v0.0.5 ]

**⬩ bug fixes**

- round up totals regardless of decimal value v1.17.1

---

## [ v0.0.4 ]

**⬩ whats new**

- add micro-interactions, transitions, and processing feedback v1.17.0

---

## [ v0.0.3b ]

---

## [ v0.0.3a ]

---

## [ v0.0.3 ]

---

## [ v0.0.2g ]

---

## [ v0.0.2f ]

---

## [ v0.0.2e ]

---

## [ v0.0.2d ]

---

## [ v0.0.2c ]

---

## [ v0.0.2b ]

---

## [ v0.0.2a ]

---

## [ v0.0.2 ]

---

## [ v0.0.1g ]

---

## [ v0.0.1f ]

---

## [ v0.0.1e ]

---

## [ v0.0.1d ]

---

## [ v0.0.1c ]

---

## [ v0.0.1b ]

---

## [ v0.0.1a ]
