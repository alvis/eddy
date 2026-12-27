import { IconButton } from '#components/primitives/IconButton';

import { useSession, useSessionStore } from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** last thing the person has to know */
export type NoticeProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/**
 * shows what went wrong until it is dismissed
 * @param props props of the component
 * @returns rendered element, nothing while there is no news
 */
export const Notice: FC<NoticeProps> = (props) => {
  const notice = useSession((state) => state.notice);
  const { dismissNotice } = useSessionStore().getState();

  return (
    notice && (
      <div
        className="
          fixed right-4 bottom-4 z-60 flex max-w-[420px] items-start gap-2
          rounded-[10px] border border-edge bg-raised py-2 pr-2 pl-4 shadow-xl
        "
        role="alert"
        {...props}>
        <p className="max-h-40 overflow-y-auto py-1.5 wrap-break-word">
          {notice}
        </p>
        <IconButton icon="close" label="Dismiss" onClick={dismissNotice} />
      </div>
    )
  );
};
