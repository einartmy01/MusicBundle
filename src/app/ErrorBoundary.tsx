import { Component, type ReactNode } from 'react';

/** Keeps one broken stat from taking down the whole dashboard. Resets when `resetKey` changes. */
export class ErrorBoundary extends Component<
  { children: ReactNode; resetKey: unknown },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prev: { resetKey: unknown }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  render() {
    if (this.state.error) {
      return <p className="card__error">This stat failed: {this.state.error.message}</p>;
    }
    return this.props.children;
  }
}
