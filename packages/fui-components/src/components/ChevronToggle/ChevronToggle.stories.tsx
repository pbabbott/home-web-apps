import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { ChevronToggle } from './ChevronToggle';

const meta = {
  title: 'Buttons & Navigation/ChevronToggle',
  component: ChevronToggle,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    open: {
      control: 'boolean',
      description: 'Whether the controlled content is expanded',
    },
    disabled: {
      control: 'boolean',
      description: 'Whether the toggle is disabled',
    },
    onClick: { action: 'click' },
  },
  args: {
    onClick: fn(),
  },
} satisfies Meta<typeof ChevronToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  args: { open: false },
};

export const Open: Story = {
  args: { open: true },
};

export const Disabled: Story = {
  args: { open: false, disabled: true },
};
