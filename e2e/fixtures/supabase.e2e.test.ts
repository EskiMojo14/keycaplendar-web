import { randomUUID } from "node:crypto";

import { supabaseFixtures } from "./supabase";
import { expect, test as base } from "./test";

const test = base.extend(supabaseFixtures);

test("the public client can read but cannot write catalogue records", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = randomUUID();
  const adminProfile = `admin-${suffix}`;
  const publicProfile = `public-${suffix}`;

  testStack.defer(async () => {
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [adminProfile, publicProfile])
      .throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: adminProfile }).throwOnError();
  const { data, error } = await supabase
    .from("profiles")
    .select("name")
    .eq("name", adminProfile)
    .single();
  if (error) throw error;
  expect(data.name).toBe(adminProfile);

  const { error: insertError } = await supabase.from("profiles").insert({ name: publicProfile });
  expect(insertError).not.toBeNull();
});
