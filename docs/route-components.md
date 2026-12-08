# Route components

Put each route-specific component in a `-components/<component-name>/`
directory near the route that uses it. Keep the component's styles, copy,
stories, tests and other sidecars in that directory. Do not place individual
component files alongside route modules.

For example, the keyset detail route keeps its detail component in
[`-components/keyset-detail/`](<../src/routes/(keysets)/keysets/-components/keyset-detail/>).
Route-level loaders, copy and route definitions remain outside component
directories. Shared components belong in their existing shared location.
