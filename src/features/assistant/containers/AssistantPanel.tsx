import { useState } from 'react';

import { Button } from '#components/primitives/Button';
import { IconButton } from '#components/primitives/IconButton';

import { getPlans, useSession, useSessionStore } from '#session';

import { Face } from '../components/Face';

import { AskBox } from './AskBox';
import { Conversation } from './Conversation';
import { ToolsDialog } from './ToolsDialog';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { SessionState } from '#session';

/** place of Eddy beside the film */
export type AssistantPanelProps = Omit<
  ComponentPropsWithoutRef<'aside'>,
  'children'
>;

/**
 * shows Eddy with everything that was said about the film
 * @param props props of the component
 * @returns rendered element
 */
export const AssistantPanel: FC<AssistantPanelProps> = (props) => {
  const [isChoosing, setIsChoosing] = useState(false);
  const status = useSession(describeStatus);
  const isEmpty = useSession(({ talk }) => talk.entries.length === 0);
  const { startNewTalk } = useSessionStore().getState();

  return (
    <aside
      aria-label="Eddy"
      className="
        flex w-[clamp(296px,22.5vw,340px)] flex-none flex-col border-l
        border-line bg-panel
      "
      {...props}>
      <header
        className="
          flex h-10 flex-none items-center gap-2 border-b border-line pr-2.5
          pl-3
        ">
        <Face />
        <h2 className="text-[14px] font-semibold">Eddy</h2>
        <span className="min-w-0 flex-1 truncate text-[12px] text-dim">
          {status}
        </span>
        {!isEmpty && (
          <IconButton
            icon="plus"
            label="Start a new conversation"
            onClick={() => void startNewTalk()}
          />
        )}
        <Button
          icon="tools"
          size="small"
          onClick={() => {
            setIsChoosing(true);
          }}>
          Tools
        </Button>
      </header>
      <Conversation />
      <AskBox />
      {isChoosing && (
        <ToolsDialog
          onClose={() => {
            setIsChoosing(false);
          }}
        />
      )}
    </aside>
  );
};

/**
 * tells in a few words what Eddy does or waits for
 * @param state state of the open film
 * @returns words beside its name, empty when there is nothing to say
 */
function describeStatus(state: SessionState): string {
  const count = getPlans(state).length;

  if (state.thought !== undefined) {
    return 'works for you';
  }

  return count === 0
    ? ''
    : count === 1
      ? '1 suggestion waits'
      : `${count} suggestions wait`;
}
