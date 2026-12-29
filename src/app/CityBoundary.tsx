import { Component, type ReactNode } from "react";
import { supportsCity } from "../world/availability";

export class CityBoundary extends Component<{
  children: ReactNode;
  unavailable: () => void;
}> {
  state = { ready: false };
  static getDerivedStateFromError() {
    return { ready: false };
  }
  componentDidCatch() {
    this.props.unavailable();
  }
  componentDidMount() {
    if (supportsCity(() => document.createElement("canvas")))
      this.setState({ ready: true });
    else this.props.unavailable();
  }
  render() {
    return this.state.ready ? this.props.children : null;
  }
}
