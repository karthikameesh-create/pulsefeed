import { test as base, expect } from "@playwright/test";
import { installMocks } from "./api-mocks";

type Api = Awaited<ReturnType<typeof installMocks>>;

export const test = base.extend<{ api: Api }>({
  api: [async ({ context, baseURL }, use, info) => {
    const problems: string[] = [];
    const api = await installMocks(context, new URL(baseURL!).origin, problems);
    context.on("weberror", event => problems.push(event.error().stack ?? event.error().message));
    context.on("console", message => {
      const text = message.text();
      if (/Minified React error #418|react\.dev\/errors\/418|hydration (failed|mismatch)|did(n't| not) match.*server/i.test(text)) {
        problems.push("Hydration: " + text);
      } else if (message.type() === "error") {
        if (/^Failed to load resource:.*status of 503\b/.test(text) &&
            api.expectedFailures.delete(message.location().url)) return;
        problems.push(text);
      }
    });
    await use(api);
    // Keep interception active until Playwright disposes this test’s context.
    if (problems.length || info.status !== info.expectedStatus) {
      await info.attach("browser-diagnostics", {
        body: JSON.stringify({ requests: api.requests, problems }, null, 2),
        contentType: "application/json",
      });
    }
    expect(problems, "Unexpected browser errors or requests").toEqual([]);
  }, { auto: true }],
});

export { expect };
