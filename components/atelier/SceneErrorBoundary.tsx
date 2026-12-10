"use client";

import { Component, type ReactNode } from "react";

type Props = { readonly onError: () => void; readonly children: ReactNode };
type State = { readonly failed: boolean };

/** If the 3D scene throws (lost context, driver bug), hand over to the static atelier instead of breaking the page. */
export class SceneErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(): void {
    this.props.onError();
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
