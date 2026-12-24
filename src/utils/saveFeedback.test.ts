import { beforeEach, describe, expect, it, vi } from "vitest";

import { createOptimisticSave } from "@/utils/saveFeedback";

describe("createOptimisticSave", () => {
  beforeEach(() => {
    vi.stubGlobal("alert", vi.fn());
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("shows the new value before the save finishes", () => {
    const show = vi.fn();
    void createOptimisticSave("").save("A", show, () => new Promise(() => {}));
    expect(show).toHaveBeenCalledExactlyOnceWith("A");
  });

  it("returns to the last saved value when a save fails", async () => {
    const show = vi.fn();
    const optimistic = createOptimisticSave("");
    await optimistic.save("A", show, () => Promise.resolve());
    await optimistic.save("B", show, () => Promise.reject(new Error("down")));
    expect(show).toHaveBeenLastCalledWith("A");
  });

  it("tracks the pending value and drops it when the save fails", async () => {
    const optimistic = createOptimisticSave("");
    optimistic.setSaved("A");
    const pending = optimistic.save("B", vi.fn(), () =>
      Promise.reject(new Error("down")),
    );
    expect(optimistic.getCurrent()).toBe("B");
    await pending;
    expect(optimistic.getCurrent()).toBe("A");
  });

  it("does not undo a newer selection when an older save fails", async () => {
    const show = vi.fn();
    const optimistic = createOptimisticSave("");
    await Promise.all([
      optimistic.save("A", show, () => Promise.reject(new Error("down"))),
      optimistic.save("A, B", show, () => Promise.resolve()),
    ]);
    expect(show).toHaveBeenLastCalledWith("A, B");
  });
});
