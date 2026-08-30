import React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onClose?: () => void;
  fallbackMessage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20">
          <div className="text-center py-8 bg-card rounded-3xl shadow-2xl p-8 mx-4 max-w-md">
            <AlertTriangle className="w-16 h-16 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Произошла ошибка</h2>
            <p className="text-muted-foreground mb-4">
              {this.props.fallbackMessage || "Что-то пошло не так. Попробуйте ещё раз."}
            </p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, error: undefined });
                this.props.onClose?.();
              }}
            >
              Закрыть
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
