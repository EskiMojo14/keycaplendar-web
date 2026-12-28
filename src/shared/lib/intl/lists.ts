/**
 * Such as "GMK, ePBT, and KAT". Uses `en-US` because `en-GB` leaves out the
 * Oxford comma.
 */
export const conjunction = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" });
