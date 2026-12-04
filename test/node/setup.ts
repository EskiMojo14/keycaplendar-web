import "#test/common/setup";
import { network } from "virtual:msw";
import { beforeAll, afterEach, afterAll } from "vite-plus/test";

import { enableMsw } from "#test/common/msw";

beforeAll(() => enableMsw());
afterEach(() => network.resetHandlers());
afterAll(() => network.disable());
