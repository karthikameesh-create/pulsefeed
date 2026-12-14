// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { DndProvider } from "react-dnd";
import { TestBackend, type ITestBackend } from "react-dnd-test-backend";
import { Provider } from "react-redux";
import { afterEach, expect, it, vi } from "vitest";
import { sampleFeed } from "@/features/feed/fixtures";
import { ReorderableContentCard } from "@/features/ordering/reorderable-content-card";
import { makeStore } from "@/store/store";

afterEach(cleanup);

function setup() {
  let backend: ITestBackend;
  const store = makeStore();
  const move = vi.fn();
  const items = sampleFeed.slice(1, 3);
  const options = { onCreate: (value: ITestBackend) => { backend = value; } };
  const view = (context: string) => (
    <Provider store={store}>
      <DndProvider backend={TestBackend} options={options}>
        <ul>
          {items.map((item, index) => (
            <ReorderableContentCard editing reduced={false} order={null} key={item.id} items={items} context={context} index={index} move={move} />
          ))}
        </ul>
      </DndProvider>
    </Provider>
  );
  const { container, rerender } = render(view("all"));
  const source = container.querySelector<HTMLElement>("[data-source-id]")!.dataset.sourceId!;
  act(() => backend.simulateBeginDrag([source]));
  return {
    move, items,
    changeContext: () => rerender(view("news")),
    hover(index: number) {
      const target = container.querySelectorAll("[data-target-id]")[index].getAttribute("data-target-id")!;
      act(() => backend.simulateHover([target]));
    },
    finish(drop = true) {
      act(() => {
        if (drop) backend.simulateDrop();
        backend.simulateEndDrag();
      });
    },
  };
}

it("commits a drag once on drop with both stable IDs", () => {
  const drag = setup();
  drag.hover(1);
  expect(drag.move).not.toHaveBeenCalled();
  drag.finish();
  expect(drag.move).toHaveBeenCalledExactlyOnceWith({ context: "all", id: drag.items[0].id }, drag.items[1].id);
});

it.each(["self", "cancel", "changed context"])("rejects a drag on %s", reason => {
  const drag = setup();
  if (reason === "changed context") drag.changeContext();
  drag.hover(reason === "self" ? 0 : 1);
  drag.finish(reason !== "cancel");
  expect(drag.move).not.toHaveBeenCalled();
});
