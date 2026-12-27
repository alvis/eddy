import { useEffect, useRef } from 'react';

import { useSession, useSessionStore } from '#session';

import { AccountForm } from '../components/AccountForm';

import { Answer } from './Answer';
import { WorkingBox } from './WorkingBox';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** everything that was said about the film */
export type ConversationProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
>;

/**
 * shows the conversation, and what Eddy needs before it can start
 * @param props props of the component
 * @returns rendered element
 */
export const Conversation: FC<ConversationProps> = (props) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const entries = useSession(({ talk }) => talk.entries);
  const accounts = useSession((state) => state.accounts);
  const isThinking = useSession(({ thought }) => thought !== undefined);
  const { connectAccount } = useSessionStore().getState();
  const { length } = entries;

  useEffect(() => {
    // the end of the column, as a conversation grows upward
    scrollerRef.current!.scrollTop = 0;
  }, [length]);

  return (
    <div
      ref={scrollerRef}
      className={`
        flex min-h-0 flex-1 overflow-y-auto overscroll-contain
        ${length === 0 ? 'flex-col' : 'flex-col-reverse'}
      `}
      {...props}>
      <div className="mb-auto flex flex-col gap-4 px-3.5 pt-3.5 pb-2.5">
        {length === 0 && (
          <p className="leading-relaxed text-dim">
            Eddy reads the film with you. Ask for a first cut, a shorter
            version, or what a viewer would think. Every change is a step you
            can undo.
          </p>
        )}
        <div className="contents" role="log">
          {entries.map((entry, index) =>
            entry.author === 'you' ? (
              <div
                key={entry.id}
                className="
                  flex max-w-[86%] flex-col gap-0.5 self-end
                  rounded-[14px_14px_4px_14px] bg-control px-3 py-2
                  text-[13.5px] leading-snug wrap-break-word whitespace-pre-wrap
                  select-text
                "
                dir="auto">
                {entry.about !== undefined && (
                  <span className="text-[12px] text-dim">
                    About: {entry.about}
                  </span>
                )}
                {entry.text}
              </div>
            ) : isThinking && index === length - 1 ? (
              <WorkingBox key={entry.id} entry={entry} />
            ) : (
              <Answer key={entry.id} entry={entry} />
            ),
          )}
        </div>
        {accounts
          .filter(({ isConnected }) => !isConnected)
          .map(({ service }) => (
            <AccountForm
              key={service}
              service={service}
              onConnect={async (key) => connectAccount(service, key)}
            />
          ))}
      </div>
    </div>
  );
};
