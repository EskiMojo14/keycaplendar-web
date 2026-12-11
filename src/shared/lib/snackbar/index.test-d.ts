import { expectTypeOf, test } from "vite-plus/test";

import type { showSnackbar } from ".";
import type { flashSnackbar } from "./flash";

test("serialized snackbar options do not accept action callbacks", () => {
  type Options = Parameters<typeof showSnackbar>[0];
  type Action = { label: string; onClick: () => void };
  expectTypeOf<{ message: string; serialize: true }>().toExtend<Options>();
  expectTypeOf<{ message: string; action: Action }>().toExtend<Options>();
  expectTypeOf<{ message: string; serialize: true; action: Action }>().not.toExtend<Options>();
});

test("flash messages cannot include action callbacks", () => {
  type Input = Parameters<typeof flashSnackbar>[1];
  type Action = { label: string; onClick: () => void };
  expectTypeOf<{ message: string; duration: null }>().toExtend<Input>();
  expectTypeOf<{ message: string; action: Action }>().not.toExtend<Input>();
});
