import { useCallback } from "react";

import errorSound from "#/shared/assets/sounds/alert_error-01.ogg?url";
import removeSound from "#/shared/assets/sounds/navigation_backward-selection-minimal.ogg?url";
import navigateSound from "#/shared/assets/sounds/navigation_forward-selection-minimal.ogg?url";
import notifySound from "#/shared/assets/sounds/notification_simple-01.ogg?url";
import toggleOffSound from "#/shared/assets/sounds/state-change_confirm-down.ogg?url";
import toggleOnSound from "#/shared/assets/sounds/state-change_confirm-up.ogg?url";
import { useSound } from "#/shared/components/prefs/context";

const soundUrls = {
  toggleOn: toggleOnSound,
  toggleOff: toggleOffSound,
  navigate: navigateSound,
  remove: removeSound,
  notify: notifySound,
  error: errorSound,
};

export type SoundEffect = keyof typeof soundUrls;
export type PlaySoundEffect = (effect: SoundEffect) => void;

let audioContext: AudioContext | undefined;
const buffers = new Map<SoundEffect, Promise<AudioBuffer>>();

function getAudioContext() {
  audioContext ??= new AudioContext();
  return audioContext;
}

async function loadBuffer(context: AudioContext, effect: SoundEffect) {
  const response = await fetch(soundUrls[effect]);
  const data = await response.arrayBuffer();
  return context.decodeAudioData(data);
}

function getBuffer(context: AudioContext, effect: SoundEffect) {
  return buffers.getOrInsertComputed(effect, () => {
    const buffer = loadBuffer(context, effect);
    // Forget failures so a later play can retry, e.g. after a network error.
    buffer.catch(() => buffers.delete(effect));
    return buffer;
  });
}

async function startSound(effect: SoundEffect) {
  const context = getAudioContext();
  // Browsers suspend contexts created without a user gesture; resuming here retries on each play.
  if (context.state === "suspended") void context.resume();
  const buffer = await getBuffer(context, effect);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
}

async function prepareAudioContext() {
  const context = getAudioContext();
  if (context.state === "suspended") await context.resume();
}

/** Prepares audio during a user gesture for feedback after an asynchronous action. */
export function usePrepareSoundEffect() {
  const { sound } = useSound();
  return useCallback(() => {
    if (sound) void prepareAudioContext().catch(() => {});
  }, [sound]);
}

/** Plays a sound regardless of the user's sound preference. Prefer `useSoundEffect`. */
export function playSound(effect: SoundEffect) {
  // Sounds are optional feedback; unsupported formats (e.g. Vorbis before Safari 18.4) stay silent.
  startSound(effect).catch(() => {});
}

/** Returns a function that plays a sound when the user's sound preference is on. */
export function useSoundEffect(): PlaySoundEffect {
  const { sound } = useSound();
  return useCallback(
    (effect) => {
      if (sound) playSound(effect);
    },
    [sound],
  );
}
