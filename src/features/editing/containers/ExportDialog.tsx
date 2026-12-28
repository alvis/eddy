import { useEffect, useRef } from 'react';

import { Button } from '#components/primitives/Button';

import { useEditing, useEditingStore } from '../hooks/useEditing';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** window about the running export */
export type ExportDialogProps = Omit<
  ComponentPropsWithoutRef<'dialog'>,
  'children'
> & {
  onShowFile: (path: string) => void;
};

const PERCENT = 100;

/**
 * shows how far an export is, and where its file is afterwards
 * @param props props of the component
 * @param props.onShowFile shows the file in its folder
 * @returns rendered element
 */
export const ExportDialog: FC<ExportDialogProps> = ({
  onShowFile,
  ...dialogProps
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const exporting = useEditing((state) => state.exporting);
  const { cancelExport, closeExport } = useEditingStore().getState();
  const isOpen = exporting !== undefined;

  useEffect(() => {
    if (isOpen) {
      dialogRef.current!.showModal();
    } else {
      dialogRef.current!.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="export-title"
      className="
        m-auto w-[420px] rounded-[14px] border border-edge bg-panel p-5 text-ink
        backdrop:bg-black/60
      "
      onCancel={(event) => {
        event.preventDefault();
      }}
      {...dialogProps}>
      {exporting?.status === 'running' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-[15px] font-semibold" id="export-title">
            Exporting your film
          </h2>
          <progress
            aria-label="Finished part"
            className="
              h-1.5 w-full appearance-none overflow-hidden rounded-full
              [&::-webkit-progress-bar]:bg-control
              [&::-webkit-progress-value]:bg-ink
            "
            value={exporting.share}
          />
          <div className="flex items-center justify-between">
            <span className="text-dim">
              {Math.floor(exporting.share * PERCENT)}% done
            </span>
            <Button onClick={() => void cancelExport()}>Stop</Button>
          </div>
        </div>
      )}
      {exporting?.status === 'done' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-[15px] font-semibold" id="export-title">
            Your film is ready
          </h2>
          <p className="break-all text-dim">{exporting.path}</p>
          <div className="flex justify-end gap-2">
            <Button variant="quiet" onClick={closeExport}>
              Close
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                onShowFile(exporting.path);
              }}>
              Show in Finder
            </Button>
          </div>
        </div>
      )}
      {exporting?.status === 'failed' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-[15px] font-semibold" id="export-title">
            The export did not work
          </h2>
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-dim">
            {exporting.reason}
          </p>
          <Button className="self-end" onClick={closeExport}>
            Close
          </Button>
        </div>
      )}
    </dialog>
  );
};
