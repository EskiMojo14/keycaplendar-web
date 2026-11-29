# State management

The app's Redux Toolkit store is created by `makeStore` in
[`src/shared/store/index.tsx`](../src/shared/store/index.tsx). `getRouter`
creates one store per router instance, keeping server-rendered requests isolated.
`setupReduxIntegration` in
[`src/shared/store/router.tsx`](../src/shared/store/router.tsx) provides the
store to route components and composes Redux with TanStack Router's existing
wrapper and hydration hooks.

Use the typed `useAppSelector`, `useAppDispatch`, and `useAppStore` hooks from
[`src/shared/store/hooks.ts`](../src/shared/store/hooks.ts). Add application
slices to `rootReducer` in
[`src/shared/store/reducer.ts`](../src/shared/store/reducer.ts). Listener
middleware is available through the typed helpers in
[`src/shared/store/listener.ts`](../src/shared/store/listener.ts).
For queued app feedback, see [Snackbars](snackbars.md).
