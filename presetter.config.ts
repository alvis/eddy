import esm from '@presetter/preset-esm';
import node from '@presetter/preset-node';
import react from '@presetter/preset-react';
import storybook from '@presetter/preset-storybook';
import strict from '@presetter/preset-strict';
import web from '@presetter/preset-web';
import tailwindcss from '@tailwindcss/vite';
import { playwright } from '@vitest/browser-playwright';
import { mergeByKey, preset } from 'presetter';
import { mergeConfig } from 'vite';

import { name } from './package.json' with { type: 'json' };

import type { UserConfig } from 'vite';

/** a browser with a camera that turns and a microphone that beeps, as recordings are tested with them */
const launchOptions = {
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
};

export default preset(name, {
  extends: [esm, node, strict, web, react, storybook],
  scripts: {
    // the window is checked in a browser and the export with real files, so only all of them together cover everything
    'test:coverage':
      'run-s "test:vitest -- --project=UNIT --project=INT --project=STO --coverage {@}" --',
    'pretest:coverage': 'run-s pretest:unit:playwright',
    // Electron fetches its own program when it is first needed
    'pretest:e2e:electron': 'install-electron',
    'pretest:e2e:build': 'electron-vite build',
  },
  override: {
    assets: {
      '.gitignore': ['/out', '/release'],
      'vitest.config.ts': {
        default: {
          test: {
            projects: mergeByKey('test.name', [
              {
                test: {
                  name: 'STO',
                  browser: { provider: playwright({ launchOptions }) },
                },
              },
            ]),
          },
        },
      },
      '.storybook/main.ts': {
        default: {
          framework: '@storybook/react-vite',
          core: { disableTelemetry: true },
          viteFinal: (config: UserConfig) =>
            mergeConfig(config, {
              plugins: [tailwindcss()],
              // found late otherwise, which reloads the page during a test
              optimizeDeps: { include: ['zod', 'zustand', 'zustand/vanilla'] },
            }),
        },
      },
    },
  },
});
