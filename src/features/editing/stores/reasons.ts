/**
 * turns an error into a sentence for the person
 * @param error whatever went wrong
 * @returns its message without the part the desktop side adds
 */
export function getReason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  return message.replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    '',
  );
}
