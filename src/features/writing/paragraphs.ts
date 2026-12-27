/**
 * splits a text into the lines of a script
 * @param text text that somebody wrote or pasted
 * @returns paragraphs with something in them
 */
export function splitParagraphs(text: string): string[] {
  return text
    .split('\n')
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
