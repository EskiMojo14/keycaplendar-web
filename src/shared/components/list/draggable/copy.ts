export const reorder = (name: string) => `Reorder ${name}`;
export const pickedUp = (name: string, position: number, total: number) =>
  `Picked up ${name}, position ${position} of ${total}.`;
export const moved = (name: string, position: number, total: number) =>
  `${name}, position ${position} of ${total}.`;
export const dropped = (name: string, position: number, total: number) =>
  `Dropped ${name}, position ${position} of ${total}.`;
export const cancelled = (name: string) => `Reordering ${name} cancelled.`;
