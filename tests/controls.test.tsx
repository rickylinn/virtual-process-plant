// @vitest-environment jsdom
import { it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Session } from "../src/simulation/session";
import { Controls, Settings } from "../src/components/Controls";
import { Layout } from "../src/app/Layout";

afterEach(cleanup);
it("adjusts the manual valve and disables inactive gains", () => {
  const s = new Session(false);
  function panel() {
    return (
      <Controls s={s} open={vi.fn()} refresh={() => view.rerender(panel())} />
    );
  }
  const view = render(panel());
  fireEvent.click(screen.getByText("Manual"));
  const valve = screen.getByLabelText("Manual valve");
  fireEvent.change(valve, { target: { value: "40" } });
  fireEvent.blur(valve);
  expect(s.loop.point.mv).toBe(40);
  fireEvent.click(screen.getByText("Auto"));
  expect(s.loop.point.mv).toBe(40);
  fireEvent.click(screen.getByText("PI"));
  expect(screen.getByLabelText("Kd").hasAttribute("disabled")).toBe(true);
});
it("prevents incompatible sampling and resets after a valid edit", () => {
  const s = new Session();
  const close = vi.fn();
  render(<Settings s={s} panel="Process settings" close={close} />);
  const sample = screen.getByLabelText(/Controller sample/);
  fireEvent.change(sample, { target: { value: "0.12" } });
  fireEvent.click(screen.getByText("Apply & reset"));
  expect(screen.getByRole("alert").textContent).toContain("multiple");
  expect(close).not.toHaveBeenCalled();
  fireEvent.change(sample, { target: { value: "0.25" } });
  fireEvent.click(screen.getByText("Apply & reset"));
  expect(s.loop.time).toBe(0);
  expect(s.pid.interval).toBe(0.25);
  expect(close).toHaveBeenCalled();
});
it("restores the selected theme after remounting", () => {
  const layout = <Layout open={vi.fn()}>Workspace</Layout>;
  render(layout);
  fireEvent.click(screen.getByLabelText("Dark theme"));
  cleanup();
  render(layout);
  expect(screen.getByLabelText("Light theme")).toBeTruthy();
});
