import { randomUUID } from "node:crypto";

import { supabaseFixtures } from "./supabase";
import { createTest, expect } from "./test";

const test = createTest({}).extend(supabaseFixtures);

test("the public client can read but cannot write catalogue records", async ({
  supabase,
  supabaseAdmin,
}) => {
  const suffix = randomUUID();
  const adminProfile = `admin-${suffix}`;
  const publicProfile = `public-${suffix}`;

  try {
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
  } finally {
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [adminProfile, publicProfile])
      .throwOnError();
  }
});
