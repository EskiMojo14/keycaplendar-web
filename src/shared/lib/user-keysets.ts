import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { requireCurrentUser } from "#/shared/lib/auth/current-user";
import { Constants, type Enums } from "#types/supabase.gen";

const categorySchema = v.picklist(Constants.public.Enums.user_keyset_category);
const membershipSchema = v.object({
  keysetId: v.pipe(v.string(), v.minLength(1)),
  category: categorySchema,
});
export type UserKeysetCategory = Enums<"user_keyset_category">;

export const addUserKeyset = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser])
  .validator(membershipSchema)
  .handler(async ({ context, data }) => {
    const userId = context.currentUser.sub;
    const { error } = await context.supabase
      .from("user_keysets")
      .upsert(
        { user_id: userId, keyset_id: data.keysetId, category: data.category },
        { onConflict: "user_id,keyset_id,category", ignoreDuplicates: true },
      );
    if (error) throw error;
  });

export const removeUserKeyset = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser])
  .validator(membershipSchema)
  .handler(async ({ context, data }) => {
    const userId = context.currentUser.sub;
    const { error } = await context.supabase
      .from("user_keysets")
      .delete()
      .eq("user_id", userId)
      .eq("keyset_id", data.keysetId)
      .eq("category", data.category);
    if (error) throw error;
  });
