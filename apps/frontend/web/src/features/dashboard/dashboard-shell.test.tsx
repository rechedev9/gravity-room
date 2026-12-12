import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DashboardShell } from './dashboard-shell';

describe('DashboardShell', () => {
  it('renders only the sections that are provided (progressive disclosure)', () => {
    render(
      <DashboardShell hero={<div>HERO</div>} kpi={<div>KPI</div>} recent={<div>RECENT</div>} />
    );

    expect(screen.getByText('HERO')).toBeInTheDocument();
    expect(screen.getByText('KPI')).toBeInTheDocument();
    expect(screen.getByText('RECENT')).toBeInTheDocument();
    expect(screen.queryByText('HEATMAP')).not.toBeInTheDocument();
    expect(screen.queryByText('SPLIT')).not.toBeInTheDocument();
  });

  it('renders every provided section in dashboard order', () => {
    render(
      <DashboardShell
        mentor={<div>MENTOR</div>}
        hero={<div>HERO</div>}
        kpi={<div>KPI</div>}
        guide={<div>GUIDE</div>}
        heatmap={<div>HEATMAP</div>}
        split={<div>SPLIT</div>}
        recent={<div>RECENT</div>}
      />
    );

    expect(screen.getByText('HERO')).toAppearBefore(screen.getByText('MENTOR'));
    const labels = ['HERO', 'MENTOR', 'KPI', 'GUIDE', 'HEATMAP', 'SPLIT', 'RECENT'];
    for (const label of labels) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('omits the kpi slot entirely when not provided (no empty wrapper/gap)', () => {
    const { container } = render(
      <DashboardShell hero={<div>HERO</div>} recent={<div>RECENT</div>} />
    );

    expect(screen.getByText('HERO')).toBeInTheDocument();
    expect(screen.getByText('RECENT')).toBeInTheDocument();
    // Only two direct children rendered (hero + recent) - no leftover empty
    // StaggerItem wrapper for the absent kpi slot.
    expect(container.firstElementChild?.children).toHaveLength(2);
  });
});
