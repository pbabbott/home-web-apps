import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../../components/Badge/Badge';
import { Timeline } from '../../components/Timeline/Timeline';
import { TransparentPanel } from '../../components/TransparentPanel/TransparentPanel';
import { Typography } from '../../components/Typography/Typography';

const meta = {
  title: 'Showcase/Timeline',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const EVENTS = [
  {
    day: 'NOV 27, 2026',
    meta: 'TODAY · 3 EVENTS',
    items: [
      {
        t: '10:24 AM',
        who: 'AUDIBLE',
        amt: '-$9.88',
        cat: 'Streaming Services',
        status: 'Approved',
        color: 'success',
      },
      {
        t: '10:24 AM',
        who: 'YOUTUBE',
        amt: '-$17.68',
        cat: 'Streaming Services',
        status: 'Approved',
        color: 'success',
      },
      {
        t: '10:24 AM',
        who: 'SPOTIFY',
        amt: '-$24.16',
        cat: 'Streaming Services',
        status: 'Skipped',
        color: 'warning',
      },
    ],
  },
  {
    day: 'NOV 26, 2026',
    meta: '1 EVENT',
    items: [
      {
        t: '07:18 PM',
        who: 'MICROSOFT 365',
        amt: '-$12.99',
        cat: 'Software Subscriptions',
        status: 'Failed',
        color: 'error',
      },
    ],
  },
] as const;

/** Dated groups with expandable event rows, the audit-log shape. */
export const AuditLog: Story = {
  render: () => (
    <TransparentPanel color="dark" className="max-w-4xl p-6">
      <Timeline.Root>
        {EVENTS.map((g) => (
          <Timeline.Group key={g.day} label={g.day} meta={g.meta}>
            {g.items.map((e, i) => (
              <Timeline.Item
                key={`${g.day}-${i}`}
                color={e.color}
                pulse={g.day === EVENTS[0].day && i === 0}
                summary={
                  <div className="flex items-center gap-4 py-2">
                    <Typography
                      variant="body2"
                      className="w-20 text-neutral-400"
                    >
                      {e.t}
                    </Typography>
                    <Typography variant="body1" className="flex-1">
                      {e.who}
                    </Typography>
                    <Typography variant="body1">{e.amt}</Typography>
                    <Badge color={e.color}>{e.status}</Badge>
                  </div>
                }
              >
                <Typography variant="body2" className="text-neutral-300">
                  Categorized as {e.cat}
                </Typography>
              </Timeline.Item>
            ))}
          </Timeline.Group>
        ))}
      </Timeline.Root>
    </TransparentPanel>
  ),
};
