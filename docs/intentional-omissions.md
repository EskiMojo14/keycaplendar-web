# Intentional omissions

Features that KeycapLendar leaves out on purpose. Don't report them as gaps or
open issues for them. If one is reconsidered, update this page in the same
change.

## Browsing and search

- **More catalogue views:** results have card and list views only. An image grid
  would be very similar to cards, and a compact view to the list, so neither is
  worth the extra maintenance.
- **Saved filter presets:** filters are kept in the URL, so a filtered view can
  be bookmarked or shared
  ([#198](https://github.com/EskiMojo14/keycaplendar-web/issues/198)).
- **Filtering Explore by saved sets:** the same URL would show different people
  different results. My Sets lists saved sets instead
  ([#281](https://github.com/EskiMojo14/keycaplendar-web/issues/281)).
- **Searching by vendor or region, or across fields:** use Explore's filters. See
  [Keyset search](data-authorization.md#keyset-search).
- **Filtering by kit, or by whether a set comes as blanks:** kits often change
  between an interest check and its group buy, so keeping this up to date would be
  too much work for editors. Searching for "blank" still finds sets with it in
  their name.

## Saved sets

- **A built-in Bought category:** people can make a
  [collection](data-authorization.md#custom-collections) for the sets they've
  bought ([#282](https://github.com/EskiMojo14/keycaplendar-web/issues/282)).

## Preferences

- **Scheduled dark theme:** the theme is light, dark, or the system setting.
  Following the system is now standard, so switching at chosen times isn't worth
  the extra complexity.

## Content and history

- **Guides:** the interface should be clear enough without them
  ([#197](https://github.com/EskiMojo14/keycaplendar-web/issues/197)).
- **Change history:** there is no public changelog or editorial audit log
  ([#35](https://github.com/EskiMojo14/keycaplendar-web/issues/35)). Sets can be
  sorted and grouped by when they were added or last updated, without showing
  what changed.
