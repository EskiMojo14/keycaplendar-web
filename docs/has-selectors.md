# `:has()` performance

`:has()` is fine for most component styles. A few forms make the browser
restyle the whole page whenever an unrelated element is added, removed, or
opened, which on Explore means thousands of elements. Opening a sheet or
switching tabs does this several times, so it shows up as stutter on tablets.

## Forms to avoid

The cost comes from what follows `:has()`, not from how often the rule matches:

- **Any element after it:** `.row:has(> .search) > *`, or a list of element
  types such as `.card:has(.action) :where(a, button)`.
- **`::details-content` after it:** `.details:has(> summary:focus-visible)::details-content`.
- **Many descendants of the root:** `:root:has(.tooltip:popover-open) .tooltip-trigger`.

These also combine: each can look cheap alone and be expensive beside another.

## What to use instead

- **Known when rendering:** add a modifier class. `TopAppBar` adds
  `top-app-bar__row--search` when it has a search field and no title, and `Card`
  adds `card--has-action` from its `hasAction` prop. The class is in the server's
  HTML, so the styles apply before the page hydrates.
- **Depends on another component or an event:** toggle an attribute from
  JavaScript. An open tooltip sets `data-tooltip-open` on the root.
- **Affects only the element with `:has()`:** set a custom property there and
  read it in the other rule. Expandable lists set `--_list-expandable-duration`.

## Checking a page

With the page's production build open and CPU throttling on, time a style flush
after adding an empty element to `body`:

```js
document.body.offsetWidth;
const start = performance.now();
document.body.append(document.createElement("i"));
document.body.offsetWidth;
console.log(performance.now() - start);
```

A time close to that of a full restyle, such as after setting a custom property
on the root, means a rule is matching too broadly. Remove `:has()` rules in
halves to find it.
