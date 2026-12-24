import React from "react";
import { Button, Result } from "antd";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Terjadi kendala saat memuat halaman.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("UI ErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24, maxWidth: 560, margin: "40px auto" }}>
          <Result
            status="warning"
            title="Halaman sedang dipulihkan"
            subTitle="Terjadi kesalahan sementara. Klik muat ulang untuk melanjutkan dengan mode aman."
            extra={
              <Button
                type="primary"
                onClick={() => {
                  this.setState({ hasError: false, message: "" });
                  window.location.reload();
                }}
              >
                Muat Ulang
              </Button>
            }
          />
        </div>
      );
    }
    return this.props.children;
  }
}
