import { useEffect, useRef } from 'react';

import { getPermission, TOOL_GROUPS, TOOLS } from '#assistant';
import { Button } from '#components/primitives/Button';
import { IconButton } from '#components/primitives/IconButton';
import { Segments } from '#components/primitives/Segments';

import { useSession, useSessionStore } from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Permission } from '#assistant';
import type { Service } from '#bridge';

/** window about what Eddy may do */
export type ToolsDialogProps = Omit<
  ComponentPropsWithoutRef<'dialog'>,
  'children' | 'onClose'
> & {
  onClose: () => void;
};

const PERMISSIONS: Array<{ value: Permission; label: string }> = [
  { value: 'does', label: 'Does it' },
  { value: 'asks', label: 'Asks' },
  { value: 'off', label: 'Off' },
];

const SERVICE_NAMES: Record<Service, string> = {
  claude: 'Claude, for thinking and writing',
  openai: 'OpenAI, for listening and watching',
};

/**
 * lets the person decide what Eddy does alone, and which services it uses
 * @param props props of the component
 * @param props.onClose called when the person is done
 * @returns rendered element
 */
export const ToolsDialog: FC<ToolsDialogProps> = ({
  onClose,
  ...dialogProps
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const preferences = useSession((state) => state.preferences);
  const accounts = useSession((state) => state.accounts);
  const { setPermission, disconnectAccount } = useSessionStore().getState();

  useEffect(() => {
    dialogRef.current!.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tools-title"
      className="
        m-auto max-h-[86%] w-[860px] flex-col rounded-[14px] border border-edge
        bg-panel text-ink
        backdrop:bg-black/60
        open:flex
      "
      onClose={onClose}
      {...dialogProps}>
      <header
        className="
          flex flex-none items-center justify-between gap-4 border-b border-line
          py-2.5 pr-2.5 pl-4.5
        ">
        <div>
          <h2 className="text-[15px] font-semibold" id="tools-title">
            What Eddy may do
          </h2>
          <p className="text-[12.5px] text-dim">
            “Does it” changes the film at once, as a step you can undo. “Asks”
            shows you a suggestion first.
          </p>
        </div>
        <IconButton
          icon="close"
          label="Close"
          onClick={() => {
            dialogRef.current!.close();
          }}
        />
      </header>
      <div
        className="
          grid min-h-0 grid-cols-2 gap-x-9 overflow-y-auto px-4.5 pb-4.5
        ">
        {TOOL_GROUPS.map(({ group, label }) => (
          <section key={group} aria-label={label}>
            <h3 className="pt-4 pb-1 text-[12px] font-semibold text-dim">
              {label}
            </h3>
            {TOOLS.filter((tool) => tool.group === group).map((tool) => (
              <div
                key={tool.name}
                className="
                  flex min-h-[38px] items-center justify-between gap-3 border-b
                  border-line
                ">
                <span className="min-w-0">{tool.title}</span>
                <Segments
                  label={tool.title}
                  options={PERMISSIONS.filter(
                    // there is nothing to decide about a look at the film
                    ({ value }) => tool.kind === 'edit' || value !== 'asks',
                  )}
                  value={getPermission(preferences, tool)}
                  onChoose={(value) =>
                    void setPermission(tool.name, value as Permission)
                  }
                />
              </div>
            ))}
          </section>
        ))}
        <section aria-label="Accounts" className="col-span-2">
          <h3 className="pt-4 pb-1 text-[12px] font-semibold text-dim">
            Accounts
          </h3>
          {accounts.map(({ service, isConnected }) => (
            <div
              key={service}
              className="
                flex min-h-[38px] items-center justify-between gap-3 border-b
                border-line
              ">
              <span>{SERVICE_NAMES[service]}</span>
              {isConnected ? (
                <Button
                  size="small"
                  onClick={() => void disconnectAccount(service)}>
                  Disconnect
                </Button>
              ) : (
                <span className="text-dim">Not connected</span>
              )}
            </div>
          ))}
        </section>
      </div>
    </dialog>
  );
};
