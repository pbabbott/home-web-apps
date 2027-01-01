import type { Meta, StoryObj } from '@storybook/react-vite';
import { HexagonCluster } from './HexagonCluster';

const meta: Meta<typeof HexagonCluster> = {
  title: 'Buttons & Navigation/HexagonCluster',
  component: HexagonCluster,
  parameters: {
    layout: 'centered',
  },
  globals: {
    backgrounds: { value: 'dark', grid: true },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 600 }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    tiles: [
      { column: 0, row: 1, label: 'Healthy', status: 'healthy' },
      { column: 1, row: 0, label: 'Warning', status: 'warning' },
      { column: 1, row: 2, label: 'Error', status: 'error' },
      { column: 2, row: 1, label: 'Unknown', status: 'unknown' },
      { column: 3, row: 2, label: 'Active', active: true },
      { column: 3, row: 4, label: '+', dimmed: true },
    ],
  },
};
