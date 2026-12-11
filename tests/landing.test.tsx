// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import Home from "@/app/page";

afterEach(cleanup);

it("renders the PulseFeed brand and a primary heading in the main landmark", () => {
  render(<Home />);

  expect(within(screen.getByRole("banner")).getByText("PulseFeed")).toBeVisible();
  expect(
    within(screen.getByRole("main")).getByRole("heading", {
      level: 1,
      name: "Your world, curated.",
    }),
  ).toBeVisible();
});
