import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressBar } from './ProgressBar';

const meta = {
  title: 'Data Display/ProgressBar',
  component: ProgressBar,
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <div className="w-64 p-4 bg-neutral-900">
        <Story />
      </div>
    ),
  ],
  args: { value: 70, 'aria-label': 'Progress' },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100 } },
    max: { control: { type: 'number', min: 1 } },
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
    glow: { control: 'boolean' },
    animated: { control: 'boolean' },
    delay: { control: { type: 'number', min: 0 } },
    height: { control: { type: 'number', min: 2, max: 24 } },
  },
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ValueEmpty: Story = { args: { value: 0 } };
export const ValueHalf: Story = { args: { value: 50 } };
export const ValueFull: Story = { args: { value: 100 } };

export const CustomMax: Story = { args: { value: 15, max: 55 } };

export const ColorPrimary: Story = { args: { color: 'primary' } };
export const ColorSecondary: Story = { args: { color: 'secondary' } };
export const ColorSuccess: Story = { args: { color: 'success' } };
export const ColorWarning: Story = { args: { color: 'warning' } };
export const ColorError: Story = { args: { color: 'error' } };
export const ColorNeutral: Story = { args: { color: 'neutral' } };

export const NoGlow: Story = { args: { glow: false } };
export const Static: Story = { args: { animated: false } };
export const Delayed: Story = { args: { delay: 400 } };

export const Thin: Story = { args: { height: 2 } };
export const Thick: Story = { args: { height: 14 } };
