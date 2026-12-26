import type { Preview } from '@storybook/react-vite';

import '../src/app/styles.css';

const preview: Preview = {
  parameters: {
    backgrounds: { disable: true },
    layout: 'padded',
  },
};

export default preview;
