import { useState } from 'react';

import { findTopic, useSession, useSessionStore } from '#session';

import { AskForm } from '../components/AskForm';
import { getRequests } from '../requests';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** place to ask Eddy something */
export type AskBoxProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/**
 * lets the person ask, in own words or with a request that fits the moment
 * @param props props of the component
 * @returns rendered element
 */
export const AskBox: FC<AskBoxProps> = (props) => {
  const { ask } = useSessionStore().getState();
  const label = useSession((state) => findTopic(state)?.label);
  const detail = useSession((state) => findTopic(state)?.detail);
  const workspace = useSession((state) => state.workspace);
  const isDisabled = useSession(
    ({ thought, accounts }) =>
      thought !== undefined ||
      accounts.every(
        ({ service, isConnected }) => service !== 'claude' || !isConnected,
      ),
  );
  const [dropped, setDropped] = useState<string>();
  // it comes back as soon as the person points at something else
  const topic =
    label && detail && detail !== dropped ? { label, detail } : undefined;

  return (
    <div
      className="
        flex flex-none flex-col gap-2.5 border-t border-line px-3 pt-2.5 pb-3
      "
      {...props}>
      <div className="flex flex-wrap gap-1.5">
        {getRequests(workspace, topic !== undefined).map(({ title, text }) => (
          <button
            key={title}
            className="
              h-[26px] rounded-full border border-edge px-2.5 text-[12px]
              hover:enabled:bg-control
              disabled:opacity-40
            "
            disabled={isDisabled}
            title={text}
            type="button"
            onClick={() => void ask(text, topic)}>
            {title}
          </button>
        ))}
      </div>
      <AskForm
        about={topic?.label}
        isDisabled={isDisabled}
        onAsk={(text) => void ask(text, topic)}
        onDropTopic={() => {
          setDropped(detail);
        }}
      />
    </div>
  );
};
