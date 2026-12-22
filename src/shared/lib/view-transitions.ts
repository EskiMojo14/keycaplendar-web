/**
 * Pauses running CSS transitions until `update` settles, then resumes them.
 *
 * Rendering pauses while a view transition captures the old state and runs
 * its update. Transitions started by the navigation, such as a list row taking
 * the current-item style when its link is clicked, keep running on the
 * document timeline meanwhile, so on a slow render they finish before the
 * next paint and appear to snap. Holding them from the start of the
 * navigation lets content that stays live during the view transition animate
 * once rendering resumes.
 *
 * Reading the document's animations flushes pending style changes, so
 * transitions due to changes made before the call are created and held too.
 */
export async function holdCssTransitions<T>(update: () => T | Promise<T>): Promise<T> {
  const held = document
    .getAnimations()
    .filter(
      (animation): animation is CSSTransition =>
        animation instanceof CSSTransition && animation.playState === "running",
    );
  for (const transition of held) transition.pause();
  try {
    return await update();
  } finally {
    // A transition replaced by a later style change is cancelled; playing it again would restart it.
    for (const transition of held) if (transition.playState === "paused") transition.play();
  }
}
