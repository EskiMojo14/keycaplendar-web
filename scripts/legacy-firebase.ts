import { applicationDefault, initializeApp } from "firebase-admin/app";

export const legacyFirebase = initializeApp(
  {
    credential: applicationDefault(),
    projectId: "keycaplendar",
  },
  "legacy-migration",
);
