import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import * as v from "valibot";

import { promiseAllKeyed } from "#/utils";

import { legacyFirebase } from "../legacy-firebase";

const legacyVendorSchema = v.object({
  name: v.string(),
  region: v.string(),
  storeLink: v.string(),
  endDate: v.optional(v.string()),
});

const legacyKeysetSchema = v.object({
  alias: v.string(),
  colorway: v.string(),
  designer: v.array(v.string()),
  details: v.string(),
  gbEnd: v.string(),
  gbLaunch: v.string(),
  gbMonth: v.boolean(),
  icDate: v.string(),
  image: v.string(),
  notes: v.string(),
  profile: v.string(),
  sales: v.object({ img: v.string(), thirdParty: v.boolean() }),
  shipped: v.boolean(),
  vendors: v.array(legacyVendorSchema),
});

export type LegacyVendor = v.InferOutput<typeof legacyVendorSchema>;
export type LegacyKeyset = v.InferOutput<typeof legacyKeysetSchema> & {
  id: string;
  /** When the keyset was added to the legacy site, as an ISO timestamp in milliseconds. */
  createdAt: string;
  /** When the keyset was last edited on the legacy site, in the same format. */
  updatedAt: string;
};

/** Matches `private.legacy_user_keyset_category`, which the generated types leave out. */
const savedSetCategories = ["favorites", "bought", "hidden"] as const;
export type LegacySavedSetCategory = (typeof savedSetCategories)[number];

const legacyUserSchema = v.object(
  v.entriesFromList(savedSetCategories, v.optional(v.array(v.string()), [])),
);

export interface LegacySavedSet {
  email: string;
  legacyKeysetId: string;
  category: LegacySavedSetCategory;
}

export interface RejectedSource {
  legacyId: string;
  reason: string;
}

export interface LegacyData {
  keysets: Array<LegacyKeyset>;
  /** Every legacy keyset's ID, including those rejected as invalid. */
  keysetIds: Set<string>;
  savedSets: Array<LegacySavedSet>;
  rejected: Array<RejectedSource>;
  usersWithoutEmail: number;
}

const authLookupSize = 100;

async function lookUpEmails(uids: Array<string>) {
  const auth = getAuth(legacyFirebase);
  const emails = new Map<string, string>();
  for (let start = 0; start < uids.length; start += authLookupSize) {
    const batch = uids.slice(start, start + authLookupSize).map((uid) => ({ uid }));
    const { users } = await auth.getUsers(batch);
    for (const user of users) {
      const email = user.email?.trim().toLowerCase();
      if (email) emails.set(user.uid, email);
    }
  }
  return emails;
}

/** Reads keysets and saved sets from the legacy Firestore database and Firebase Auth. */
export async function readLegacyData(): Promise<LegacyData> {
  const firestore = getFirestore(legacyFirebase);
  const { keysetDocs, userDocs } = await promiseAllKeyed({
    keysetDocs: firestore.collection("keysets").get(),
    userDocs: firestore.collection("users").get(),
  });

  const rejected: Array<RejectedSource> = [];
  const keysets: Array<LegacyKeyset> = [];
  for (const doc of keysetDocs.docs) {
    const result = v.safeParse(legacyKeysetSchema, doc.data());
    if (result.success) {
      keysets.push({
        ...result.output,
        id: doc.id,
        createdAt: doc.createTime.toDate().toISOString(),
        updatedAt: doc.updateTime.toDate().toISOString(),
      });
    } else {
      rejected.push({ legacyId: doc.id, reason: v.summarize(result.issues) });
    }
  }

  const emails = await lookUpEmails(userDocs.docs.map((doc) => doc.id));
  const savedSets: Array<LegacySavedSet> = [];
  let usersWithoutEmail = 0;
  for (const doc of userDocs.docs) {
    const result = v.safeParse(legacyUserSchema, doc.data());
    const email = emails.get(doc.id);
    if (!result.success) {
      rejected.push({ legacyId: `users/${doc.id}`, reason: v.summarize(result.issues) });
      continue;
    }
    const total = savedSetCategories.reduce(
      (sum, category) => sum + result.output[category].length,
      0,
    );
    if (!email) {
      if (total > 0) usersWithoutEmail++;
      continue;
    }
    for (const category of savedSetCategories) {
      for (const legacyKeysetId of result.output[category]) {
        savedSets.push({ email, legacyKeysetId, category });
      }
    }
  }

  return {
    keysets,
    keysetIds: new Set(keysetDocs.docs.map((doc) => doc.id)),
    savedSets,
    rejected,
    usersWithoutEmail,
  };
}
