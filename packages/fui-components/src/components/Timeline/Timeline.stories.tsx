import type { Meta, StoryObj } from '@storybook/react-vite';
import { Timeline } from './Timeline';
import { Typography } from '../Typography/Typography';

const meta = {
  title: 'Data Display/Timeline',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const row = (title: string, sub: string) => (
  <div className="flex flex-col py-2">
    <Typography variant="body2" component="span" className="text-neutral-100">
      {title}
    </Typography>
    <Typography variant="caption" component="span" className="text-neutral-400">
      {sub}
    </Typography>
  </div>
);

export const Default: Story = {
  render: () => (
    <div className="w-[640px]">
      <Timeline.Root>
        <Timeline.Group label="NOV 27, 2026" meta="TODAY · 2 EVENTS">
          <Timeline.Item summary={row('Audible', 'Software Subscriptions')} />
          <Timeline.Item summary={row('YouTube', 'Software Subscriptions')} />
        </Timeline.Group>
      </Timeline.Root>
    </div>
  ),
};

export const Colors: Story = {
  render: () => (
    <div className="w-[640px]">
      <Timeline.Root>
        <Timeline.Group label="NOV 26, 2026" meta="5 EVENTS">
          {(['primary', 'success', 'warning', 'error', 'neutral'] as const).map(
            (c) => (
              <Timeline.Item key={c} color={c} summary={row(c, 'color')} />
            ),
          )}
        </Timeline.Group>
      </Timeline.Root>
    </div>
  ),
};

export const Pulse: Story = {
  render: () => (
    <div className="w-[640px]">
      <Timeline.Root>
        <Timeline.Group label="NOV 27, 2026">
          <Timeline.Item
            pulse
            color="success"
            summary={row('Newest event', 'pulsing dot')}
          />
        </Timeline.Group>
      </Timeline.Root>
    </div>
  ),
};

export const Expandable: Story = {
  render: () => (
    <div className="w-[640px]">
      <Timeline.Root>
        <Timeline.Group label="NOV 25, 2026" meta="2 EVENTS">
          <Timeline.Item
            defaultOpen
            summary={row('Open by default', 'detail visible')}
          >
            <Typography
              variant="body2"
              component="span"
              className="text-neutral-300"
            >
              Uncategorized → Gym Membership
            </Typography>
          </Timeline.Item>
          <Timeline.Item summary={row('Collapsed', 'click the chevron')}>
            <Typography
              variant="body2"
              component="span"
              className="text-neutral-300"
            >
              Hidden detail
            </Typography>
          </Timeline.Item>
        </Timeline.Group>
      </Timeline.Root>
    </div>
  ),
};
