# Code Review

## Findings addressed

| Area | Finding | Resolution |
|---|---|---|
| Module boundaries | Room controllers read mock JSON directly instead of using the model. | Room reads now pass through `model.loadRooms()` and `model.findRoom()`. |
| DOM stability | Searching rebuilt every room card and discarded existing nodes. | Keyed updates reuse matching card nodes. |
| Pure logic | Scheduling validation must run independently of browser elements. | `logic.js` contains calculations and validation; views and controllers handle the DOM. |
| Shared state | Global mutable browser state makes modules harder to reason about. | Client code uses ES-module imports/exports and module-local state. |

## Checks

- No `window.SPACE` reference in client source.
- No top-level `var` declarations in client source.
- Views do not import the model.
- `logic.js` contains no DOM access.
- JavaScript files pass `node --check`.
