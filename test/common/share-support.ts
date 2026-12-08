export function mockShareSupport(
  share: Navigator["share"] | undefined,
  canShare: Navigator["canShare"] | undefined,
) {
  const cleanup = new DisposableStack();
  for (const [key, value] of Object.entries({ share, canShare })) {
    const original = Object.getOwnPropertyDescriptor(navigator, key);
    cleanup.defer(() => {
      if (original) Object.defineProperty(navigator, key, original);
      else Reflect.deleteProperty(navigator, key);
    });
    Object.defineProperty(navigator, key, { configurable: true, value });
  }
  return cleanup;
}
