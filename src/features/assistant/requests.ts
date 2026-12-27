import type { Workspace } from '#session';

/** request with a short name for its button */
interface Request {
  title: string;
  text: string;
}

/** requests about what the person points at */
const ABOUT_TOPIC: Request[] = [
  {
    title: 'Make this shorter',
    text: 'Make this part shorter without losing its thought.',
  },
  {
    title: 'Find a better take',
    text: 'Is there a better recording of this? Compare the ones I have.',
  },
  {
    title: 'Is this needed?',
    text: 'Does the film need this part? Be honest.',
  },
];

/** requests about the whole film */
const ABOUT_FILM: Request[] = [
  {
    title: 'First cut',
    text: 'Make a first cut from my recordings: the best take of each thought, in the order that tells the story best.',
  },
  {
    title: 'Shorter',
    text: 'Find what the film can do without, and suggest the cuts that make it shorter.',
  },
  {
    title: 'Stronger beginning',
    text: 'Find a stronger beginning, one that makes people want to go on watching.',
  },
];

/** requests about one line of the script */
const ABOUT_LINE: Request[] = [
  { title: 'Shorter', text: 'Say this line in fewer words.' },
  {
    title: 'More like me',
    text: 'Write this line the way I speak in my recordings.',
  },
  {
    title: 'Three other ways',
    text: 'Show me three other ways to say this line, in your answer.',
  },
];

/** requests about the whole script */
const ABOUT_SCRIPT: Request[] = [
  {
    title: 'What is missing?',
    text: 'What does the film not say yet that a viewer needs to know? Suggest lines for it.',
  },
  {
    title: 'Stronger beginning',
    text: 'Suggest a stronger first line for the script.',
  },
  {
    title: 'Check the script',
    text: 'Read the script as a critical viewer. Suggest what makes it clearer and shorter.',
  },
];

/**
 * finds requests that fit what the person does
 * @param workspace screen that is open
 * @param hasTopic whether the person points at something
 * @returns requests, the most useful one first
 */
export function getRequests(
  workspace: Workspace,
  hasTopic: boolean,
): Request[] {
  if (workspace === 'write') {
    return hasTopic ? ABOUT_LINE : ABOUT_SCRIPT;
  }

  return hasTopic ? ABOUT_TOPIC : ABOUT_FILM;
}
