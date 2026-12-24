import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CompanyHeader } from './CompanyHeader';

describe('CompanyHeader (reusable)', () => {
  it('renders identity, certified decision, and SNAPSHOT freshness', () => {
    render(<CompanyHeader companyName="Technology (reference)" sector="Technology" verdict="Buy" composite={76.3} confidence={0.8} freshness="SNAPSHOT" />);
    expect(screen.getByTestId('company-header')).toHaveTextContent('Technology (reference)');
    expect(screen.getByTestId('decision-badge-Buy')).toHaveTextContent('Buy');
    expect(screen.getByTestId('company-composite')).toHaveTextContent('76.3');
    expect(screen.getByTestId('freshness-snapshot')).toHaveTextContent('SNAPSHOT');
  });

  it('shows confidence unavailable when null', () => {
    render(<CompanyHeader companyName="X" sector="S" verdict="Watch" composite={47.1} confidence={null} freshness="SNAPSHOT" />);
    expect(screen.getByText('Confidence unavailable')).toBeInTheDocument();
  });

  it('renders the limitations chip only when a governed note is supplied', () => {
    const { unmount } = render(
      <CompanyHeader companyName="Industrials (reference)" sector="Industrials" verdict="Buy" composite={77.2} confidence={null} freshness="SNAPSHOT"
        certifiedLabel="CERTIFIED RESULT · v3.0.0 VERIFIED"
        limitationsLabel="WITH LIMITATIONS (VR industrials-2026-12-24)" />,
    );
    expect(screen.getByTestId('badge-limitations')).toHaveTextContent('WITH LIMITATIONS (VR industrials-2026-12-24)');
    expect(screen.getByTestId('badge-certified')).toHaveTextContent('CERTIFIED RESULT · v3.0.0 VERIFIED');
    unmount();
    render(<CompanyHeader companyName="Banking (reference)" sector="Banking" verdict="Watch" composite={47.1} confidence={null} freshness="SNAPSHOT" />);
    expect(screen.queryByTestId('badge-limitations')).toBeNull();
  });
});
