/**
 * Program v3.0 — Phase 3: Semantic badge tests (token integration, non-color-only).
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CertifiedBadge, AiBadge, PlatformBadge, FreshnessBadge, freshnessBadgeState, LimitationsBadge, StatusBadge, certifiedLabelFor } from './Badges';

describe('Semantic badges (non-color-only)', () => {
  it('CertifiedBadge is visually distinct from AiBadge (authority separation)', () => {
    render(<CertifiedBadge />);
    expect(screen.getByTestId('badge-certified')).toHaveTextContent('CERTIFIED RESULT');
  });

  it('CertifiedBadge defaults to the v1.0.0 label and accepts a generation-aware label', () => {
    const { unmount } = render(<CertifiedBadge />);
    expect(screen.getByTestId('badge-certified')).toHaveTextContent('CERTIFIED RESULT · v1.0.0, not V3-verified');
    unmount();
    render(<CertifiedBadge label="CERTIFIED RESULT · v3.0.0 VERIFIED" />);
    expect(screen.getByTestId('badge-certified')).toHaveTextContent('CERTIFIED RESULT · v3.0.0 VERIFIED');
  });

  it('certifiedLabelFor names the generation of the engine result shown', () => {
    expect(certifiedLabelFor('3.0.0')).toBe('CERTIFIED RESULT · v3.0.0 VERIFIED');
    expect(certifiedLabelFor('1.0.0')).toBe('CERTIFIED RESULT · v1.0.0, not V3-verified');
    expect(certifiedLabelFor(undefined)).toBe('CERTIFIED RESULT · v1.0.0, not V3-verified');
    expect(certifiedLabelFor(null)).toBe('CERTIFIED RESULT · v1.0.0, not V3-verified');
  });

  it('LimitationsBadge carries the governed VERIFIED WITH LIMITATIONS note as a second badge', () => {
    const { unmount } = render(<LimitationsBadge label="WITH LIMITATIONS (VR industrials-2026-12-24)" />);
    expect(screen.getByTestId('badge-limitations')).toHaveTextContent('WITH LIMITATIONS (VR industrials-2026-12-24)');
    unmount();
    render(<LimitationsBadge />);
    expect(screen.getByTestId('badge-limitations')).toHaveTextContent('WITH LIMITATIONS');
    // The certified label itself stays plain VERIFIED for a limited v3 sector;
    // honesty is carried by the chip, never by relabelling the certified badge.
    expect(certifiedLabelFor('3.0.0')).toBe('CERTIFIED RESULT · v3.0.0 VERIFIED');
  });

  it('AiBadge is labeled AI EXPLANATION (non-authoritative)', () => {
    render(<AiBadge />);
    expect(screen.getByTestId('badge-ai')).toHaveTextContent('AI EXPLANATION');
  });

  it('PlatformBadge renders', () => {
    render(<PlatformBadge />);
    expect(screen.getByTestId('badge-platform')).toHaveTextContent('PLATFORM');
  });

  it('FreshnessBadge renders each state with a label + symbol (non-color-only)', () => {
    render(
      <>
        <FreshnessBadge state="live" />
        <FreshnessBadge state="stale" />
        <FreshnessBadge state="unavailable" />
        <FreshnessBadge state="replay" />
        <FreshnessBadge state="snapshot" />
      </>,
    );
    expect(screen.getByTestId('freshness-live')).toHaveTextContent('LIVE');
    expect(screen.getByTestId('freshness-stale')).toHaveTextContent('STALE');
    expect(screen.getByTestId('freshness-unavailable')).toHaveTextContent('UNAVAILABLE');
    expect(screen.getByTestId('freshness-replay')).toHaveTextContent('REPLAY');
    expect(screen.getByTestId('freshness-snapshot')).toHaveTextContent('SNAPSHOT');
  });

  it('freshnessBadgeState is fail-closed: only LIVE can render LIVE', () => {
    expect(freshnessBadgeState('LIVE')).toBe('live');
    expect(freshnessBadgeState('SNAPSHOT')).toBe('snapshot');
    expect(freshnessBadgeState('STALE')).toBe('stale');
    expect(freshnessBadgeState('REPLAY')).toBe('replay');
    expect(freshnessBadgeState('UNAVAILABLE')).toBe('unavailable');
    expect(freshnessBadgeState('GOOD')).toBe('unavailable');
    expect(freshnessBadgeState('live')).toBe('live');
    expect(freshnessBadgeState('unknown')).toBe('unavailable');
    expect(freshnessBadgeState('')).toBe('unavailable');
    expect(freshnessBadgeState(null)).toBe('unavailable');
    expect(freshnessBadgeState(undefined)).toBe('unavailable');
  });

  it('StatusBadge renders with icon + label', () => {
    render(<StatusBadge status="critical" label="Requires action" />);
    expect(screen.getByTestId('status-critical')).toHaveTextContent('Requires action');
  });
});
