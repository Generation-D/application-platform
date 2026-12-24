import { beforeEach, describe, expect, it, vi } from "vitest";

const { selectDeleted, removeFile, application } = vi.hoisted(() => ({
  application: vi.fn(),
  selectDeleted: vi.fn(),
  removeFile: vi.fn(),
}));

function chain(result: Record<string, unknown>) {
  const query = {
    select: () => query,
    eq: () => query,
    single: async () => result,
    maybeSingle: async () => result,
    delete: () => ({ eq: () => ({ eq: () => ({ select: selectDeleted }) }) }),
  };
  return query;
}

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/components/questiontypes/utils/questiontype_selector", () => ({
  QuestionType: {},
}));
vi.mock("@/supabase-utils/cookiesUtilClient", () => ({
  getSupabaseCookiesUtilClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user" } } }) },
    from: (table: string) =>
      table === "application_table"
        ? chain(application())
        : chain({ data: { answerid: "answer" }, error: null }),
    rpc: () => chain({ data: { imagename: "photo.png" }, error: null }),
    storage: { from: () => ({ remove: removeFile }) },
  }),
}));

import { deleteAnswer } from "@/actions/answers/answers";
import { deleteImageUploadAnswer } from "@/actions/answers/deleteUpload";
import { SAVE_FAILED_MESSAGE } from "@/actions/answers/saveErrors";

describe("deleting an existing answer", () => {
  beforeEach(() => {
    application.mockReset().mockReturnValue({
      data: { applicationid: "application" },
      error: null,
    });
    selectDeleted.mockReset();
    removeFile.mockReset().mockResolvedValue({ error: null });
  });

  it("fails when the database deletes no row", async () => {
    selectDeleted.mockResolvedValue({ data: [], error: null });

    await expect(deleteAnswer("question")).rejects.toThrow(SAVE_FAILED_MESSAGE);
  });

  it("succeeds when the row was deleted", async () => {
    selectDeleted.mockResolvedValue({
      data: [{ answerid: "answer" }],
      error: null,
    });

    await expect(deleteAnswer("question")).resolves.toBeUndefined();
  });

  it("keeps the uploaded file when the answer was not deleted", async () => {
    selectDeleted.mockResolvedValue({ data: [], error: null });

    await expect(
      deleteImageUploadAnswer("question", "application"),
    ).rejects.toThrow(SAVE_FAILED_MESSAGE);
    expect(removeFile).not.toHaveBeenCalled();
  });

  it("keeps the answer and file when the application lookup fails", async () => {
    application.mockReturnValue({ data: null, error: { message: "down" } });

    await expect(
      deleteImageUploadAnswer("question", "application"),
    ).rejects.toThrow(SAVE_FAILED_MESSAGE);
    expect(selectDeleted).not.toHaveBeenCalled();
    expect(removeFile).not.toHaveBeenCalled();
  });

  it("has nothing to delete without an application", async () => {
    application.mockReturnValue({ data: null, error: null });

    await expect(deleteAnswer("question")).resolves.toBeUndefined();
    expect(selectDeleted).not.toHaveBeenCalled();
  });

  it("removes the uploaded file after deleting its answer", async () => {
    selectDeleted.mockResolvedValue({
      data: [{ answerid: "answer" }],
      error: null,
    });

    await deleteImageUploadAnswer("question", "application");

    expect(removeFile).toHaveBeenCalledWith(["user_photo.png"]);
  });
});
