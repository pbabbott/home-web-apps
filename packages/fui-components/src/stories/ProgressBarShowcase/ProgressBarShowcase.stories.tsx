import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  ProgressBar,
  type ProgressBarColor,
} from '../../components/ProgressBar/ProgressBar';
import { Typography } from '../../components/Typography/Typography';

const meta: Meta<typeof ProgressBar> = {
  title: 'Showcase/ProgressBar',
  parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof meta>;

const colors: ProgressBarColor[] = [
  'primary',
  'secondary',
  'success',
  'warning',
  'error',
  'neutral',
];

export const ColorsAndGlow: Story = {
  render: () => (
    <div className="grid w-[34rem] grid-cols-[6rem_1fr_1fr] items-center gap-x-6 gap-y-4 bg-neutral-900 p-6">
      <span />
      <Typography
        variant="caption"
        className="uppercase tracking-widest text-neutral-400"
      >
        Glow
      </Typography>
      <Typography
        variant="caption"
        className="uppercase tracking-widest text-neutral-400"
      >
        No glow
      </Typography>
      {colors.map((color) => (
        <div key={color} className="contents">
          <Typography variant="body2" className="text-neutral-300">
            {color}
          </Typography>
          <ProgressBar
            value={72}
            color={color}
            animated={false}
            aria-label={`${color} with glow`}
          />
          <ProgressBar
            value={72}
            color={color}
            glow={false}
            animated={false}
            aria-label={`${color} without glow`}
          />
        </div>
      ))}
    </div>
  ),
};

export const ScoreBreakdownStack: Story = {
  render: () => (
    <div className="flex w-[28rem] flex-col gap-4 bg-neutral-900 p-6">
      {[
        {
          label: 'Category consistency',
          points: 55,
          max: 55,
          color: 'success',
        },
        { label: 'Volume', points: 9, max: 15, color: 'success' },
        { label: 'Recurring', points: 5, max: 10, color: 'success' },
        { label: 'Stable amount', points: 7.9, max: 10, color: 'success' },
        { label: 'Recent change', points: 10, max: 10, color: 'error' },
      ].map((line) => (
        <div key={line.label} className="flex flex-col gap-1">
          <div className="flex justify-between">
            <Typography variant="body2">{line.label}</Typography>
            <Typography variant="body2" className="text-neutral-400">
              {line.points} / {line.max}
            </Typography>
          </div>
          <ProgressBar
            value={line.points}
            max={line.max}
            color={line.color as ProgressBarColor}
            animated={false}
            aria-label={line.label}
          />
        </div>
      ))}
    </div>
  ),
};
