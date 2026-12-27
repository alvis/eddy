import { getScript, useSession } from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** number of words beside the script */
export type WordCountProps = Omit<ComponentPropsWithoutRef<'span'>, 'children'>;

/**
 * tells how many words are left of what was said
 * @param props props of the component
 * @returns rendered element, nothing without words
 */
export const WordCount: FC<WordCountProps> = (props) => {
  const { words } = useSession(({ history, transcripts }) =>
    getScript(history.film, transcripts),
  );
  const shown = words.filter(({ clip }) => clip !== undefined);

  return words.length === 0 ? null : (
    <span className="text-[12px] whitespace-nowrap text-dim" {...props}>
      {shown.length} of {words.length}
    </span>
  );
};
