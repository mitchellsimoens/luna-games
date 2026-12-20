import { Component, type ReactNode } from 'react';

interface Props {
  /** Shown instead of the 3D moment when it cannot load or render. */
  fallback: ReactNode;
  /** Called once when the moment failed, so a caller waiting on it can move on. */
  onFail?(): void;
  children: ReactNode;
}

/**
 * The 3D moments are decoration: a failed lazy import (offline, stale hash) or missing WebGL
 * must never take the end dialog down with it.
 */
export class MomentBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail?.();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
