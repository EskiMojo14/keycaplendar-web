import "mix-n-matchers/vitest";
import { formDataEquality } from "mix-n-matchers/utilities";
import { expect } from "vite-plus/test";

expect.addEqualityTesters([formDataEquality]);
