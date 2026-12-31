import { Component } from 'react';
import { Button, Sheet } from './ui.jsx';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('EduCore UI ErrorBoundary caught:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="grid min-h-dvh place-items-center p-6">
          <Sheet className="max-w-md p-8 text-center">
            <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
            <p className="mt-2 text-mute">{this.state.message}</p>
            <Button
              kind="ink"
              className="mt-6 h-11 w-full"
              onClick={() => window.location.assign('/')}
            >
              Reload application
            </Button>
          </Sheet>
        </main>
      );
    }
    return this.props.children;
  }
}
