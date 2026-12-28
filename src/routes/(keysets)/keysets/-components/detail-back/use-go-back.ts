import { useCanGoBack, useRouter } from "@tanstack/react-router";

export function useGoBack() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return () => {
    if (canGoBack) {
      router.history.back();
    } else {
      void router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
    }
  };
}
