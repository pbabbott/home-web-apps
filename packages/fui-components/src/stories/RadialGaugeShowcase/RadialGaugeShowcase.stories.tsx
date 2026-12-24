import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  RadialGauge,
  type RadialGaugeColor,
} from '../../components/RadialGauge/RadialGauge';
import { Typography } from '../../components/Typography/Typography';

const meta: Meta<typeof RadialGauge> = {
  title: 'Showcase/RadialGauge',
  parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof meta>;

const confidenceRows: {
  color: RadialGaugeColor;
  name: string;
  values: number[];
}[] = [
  { color: 'success', name: 'High', values: [100, 92, 80] },
  { color: 'warning', name: 'Medium', values: [74, 62, 50] },
  { color: 'secondary', name: 'Low', values: [49, 30, 8] },
];

export const ConfidenceLevels: Story = {
  render: () => (
    <div className="flex flex-col gap-4 bg-neutral-900 p-6">
      {confidenceRows.map(({ color, name, values }) => (
        <div key={color} className="flex items-center gap-6">
          <Typography
            variant="body2"
            className="w-24 uppercase tracking-widest text-neutral-400"
          >
            {name}
          </Typography>
          {values.map((value) => (
            <RadialGauge
              key={value}
              value={value}
              color={color}
              size={140}
              animated={false}
            />
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-6 bg-neutral-900 p-6">
      {[56, 88, 120, 180].map((size) => (
        <RadialGauge
          key={size}
          value={78}
          color="primary"
          size={size}
          label={size < 88 ? '' : 'SCORE'}
          animated={false}
        />
      ))}
    </div>
  ),
};
