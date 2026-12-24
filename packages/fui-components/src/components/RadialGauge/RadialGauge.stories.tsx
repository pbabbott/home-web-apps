import type { Meta, StoryObj } from '@storybook/react-vite';
import { RadialGauge } from './RadialGauge';

const meta = {
  title: 'Data Display/RadialGauge',
  component: RadialGauge,
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <div className="p-4 bg-neutral-900">
        <Story />
      </div>
    ),
  ],
  args: { value: 78, size: 160 },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100 } },
    color: {
      control: 'select',
      options: [
        'primary',
        'secondary',
        'success',
        'warning',
        'error',
        'neutral',
      ],
    },
    size: { control: { type: 'number', min: 40, max: 400 } },
    label: { control: 'text' },
    animated: { control: 'boolean' },
  },
} satisfies Meta<typeof RadialGauge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ValueZero: Story = { args: { value: 0 } };
export const ValueLow: Story = { args: { value: 8 } };
export const ValueFull: Story = { args: { value: 100 } };

export const ColorPrimary: Story = { args: { color: 'primary' } };
export const ColorSecondary: Story = { args: { color: 'secondary' } };
export const ColorSuccess: Story = { args: { color: 'success' } };
export const ColorWarning: Story = { args: { color: 'warning' } };
export const ColorError: Story = { args: { color: 'error' } };
export const ColorNeutral: Story = { args: { color: 'neutral' } };

export const SizeSmall: Story = { args: { size: 64, label: '' } };
export const SizeLarge: Story = { args: { size: 280 } };

export const CustomLabel: Story = { args: { label: 'SCORE' } };

export const Static: Story = { args: { animated: false } };
