import { EditingWorkspace } from '#features/editing';
import { RecordingWorkspace } from '#features/recording';
import { WritingWorkspace } from '#features/writing';

import type { ReactElement } from 'react';

import type { Workspace } from '#session';

/** steps of making a film, which can be done in any order */
export const WORKSPACES: Array<{
  value: Workspace;
  label: string;
  /** what the window shows, absent until it is built */
  render?: () => ReactElement;
}> = [
  { value: 'write', label: 'Write', render: () => <WritingWorkspace /> },
  { value: 'record', label: 'Record', render: () => <RecordingWorkspace /> },
  { value: 'edit', label: 'Edit', render: () => <EditingWorkspace /> },
  { value: 'versions', label: 'Versions' },
  { value: 'review', label: 'Review' },
];
