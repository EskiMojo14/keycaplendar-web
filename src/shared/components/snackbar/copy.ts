export const dismiss = "Dismiss notification";
export const notifications = "Notifications";

export function announcement(message: string, hasAction: boolean) {
  return `${message}${hasAction ? " Actions available." : ""}`;
}
