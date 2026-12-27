import { useState } from 'react';

import { KEY_PAGES } from '#bridge';
import { Button } from '#components/primitives/Button';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Service } from '#bridge';

/** form that connects a service */
export type AccountFormProps = Omit<
  ComponentPropsWithoutRef<'form'>,
  'children' | 'onSubmit'
> & {
  service: Service;
  /** checks the key and keeps it, fails when the service refuses it */
  onConnect: (key: string) => Promise<void>;
};

const SERVICES: Record<Service, { title: string; reason: string }> = {
  claude: {
    title: 'Connect Claude',
    reason: 'Eddy thinks with Claude: it reads your film and suggests changes.',
  },
  openai: {
    title: 'Connect OpenAI',
    reason:
      'Astra listens to your recordings, so you can cut the film by its words.',
  },
};

/**
 * lets the person connect a service with a key of their own
 * @param props props of the component
 * @param props.service service to connect
 * @param props.onConnect checks the key and keeps it
 * @returns rendered element
 */
export const AccountForm: FC<AccountFormProps> = ({
  service,
  onConnect,
  ...formProps
}) => {
  const [isChecking, setIsChecking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const { title, reason } = SERVICES[service];

  const submit = async (key: string): Promise<void> => {
    setIsChecking(true);
    setProblem(undefined);

    try {
      await onConnect(key);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <form
      aria-label={title}
      className="flex flex-col gap-2 rounded-[10px] bg-raised p-3"
      onSubmit={(event) => {
        const key = new FormData(event.currentTarget).get('key') as string;

        event.preventDefault();
        void submit(key.trim());
      }}
      {...formProps}>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-[12.5px] leading-snug text-dim">
        {reason} You pay the service for what you use. The key stays encrypted
        on this Mac.
      </p>
      <input
        required
        aria-label="Key"
        autoComplete="off"
        className="
          h-[30px] rounded-[7px] border border-edge bg-ground px-2.5
          placeholder:text-faint
        "
        disabled={isChecking}
        name="key"
        placeholder="Paste your key here"
        spellCheck={false}
        type="password"
      />
      {problem !== undefined && (
        <p className="text-[12.5px] text-alert" role="alert">
          {problem}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <a
          className="
            text-[12.5px] text-dim underline
            hover:text-ink
          "
          href={KEY_PAGES[service]}
          rel="noreferrer"
          target="_blank">
          Where to get a key
        </a>
        <Button disabled={isChecking} type="submit" variant="primary">
          {isChecking ? 'Checking…' : 'Connect'}
        </Button>
      </div>
    </form>
  );
};
