import { expect, it } from "vitest";
import { cn } from "@/lib/cn";

it("includes conditional classes and omits falsy values", () => {
  expect(cn("flex", ["items-center", null], { hidden: false })).toBe(
    "flex items-center",
  );
});

it("keeps the last conflicting utility within each responsive variant", () => {
  expect(cn("px-2 sm:px-4", "px-6 sm:px-8")).toBe("px-6 sm:px-8");
});
