import { beforeEach, describe, expect, it, vi } from "vitest";

const signUp = vi.fn();
const getUser = vi.fn();
const resetPasswordForEmail = vi.fn();
const fetchRegistrationStatus = vi.fn();
const listBuckets = vi.fn();
const listObjects = vi.fn();
const removeObjects = vi.fn();
const deleteAuthUser = vi.fn();
const upsertApplication = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/supabase-utils/cookiesUtilClient", () => ({
  getSupabaseCookiesUtilClient: async () => ({
    auth: { signUp, getUser, resetPasswordForEmail },
  }),
  getSupabaseServiceRoleClient: () => ({
    storage: {
      listBuckets,
      from: (bucket: string) => ({
        list: (path: string, options: object) =>
          listObjects(bucket, path, options),
        remove: (names: string[]) => removeObjects(bucket, names),
      }),
    },
    auth: { admin: { deleteUser: deleteAuthUser } },
    from: () => ({ upsert: upsertApplication }),
  }),
}));
vi.mock("@/actions/phase", () => ({
  fetch_registration_status: fetchRegistrationStatus,
}));
vi.mock("@/components/forms/signin-form", () => ({ messageType: {} }));
vi.mock("@/components/forms/signup-form", () => ({}));

const { deleteUser, sendResetPasswordLinkFromSettings, signUpUser } =
  await import("@/actions/auth");

function validSignUpForm() {
  const formData = new FormData();
  formData.set("email", "applicant@example.com");
  formData.set("password", "Valid-Passw0rd");
  formData.set("confirm-password", "Valid-Passw0rd");
  formData.set("confirm-legal", "on");
  formData.set("captcha", "token");
  return formData;
}

describe("signUpUser registration deadline", () => {
  beforeEach(() => {
    signUp.mockReset();
    fetchRegistrationStatus.mockReset();
  });

  it("blocks signup with a retry message when the deadline cannot be verified", async () => {
    fetchRegistrationStatus.mockResolvedValue("unavailable");

    const result = await signUpUser(
      { message: "", status: "" } as never,
      validSignUpForm(),
    );

    expect(signUp).not.toHaveBeenCalled();
    expect(result.status).toBe("ERROR");
    expect(result.message).toMatch(/nicht verfügbar/);
  });

  it("blocks signup after the deadline", async () => {
    fetchRegistrationStatus.mockResolvedValue("closed");

    const result = await signUpUser(
      { message: "", status: "" } as never,
      validSignUpForm(),
    );

    expect(signUp).not.toHaveBeenCalled();
    expect(result.message).toMatch(/geschlossen/);
  });
});

describe("signUpUser with an already registered email", () => {
  it("answers like a new signup, so the form does not reveal who has applied", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost");
    fetchRegistrationStatus.mockResolvedValue("open");
    signUp.mockResolvedValue({
      data: { user: { id: "1", identities: [] } },
      error: null,
    });

    const result = await signUpUser(
      { message: "", status: "" } as never,
      validSignUpForm(),
    );

    expect(result.status).toBe("SUCCESS");
    expect(upsertApplication).not.toHaveBeenCalled();
  });
});

describe("deleteUser", () => {
  const userId = "a0000000-0000-0000-0000-00000000000a";

  beforeEach(() => {
    getUser.mockReset().mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    });
    listBuckets.mockReset().mockResolvedValue({
      data: [
        { id: "image-q1" },
        { id: "pdf-q2" },
        { id: "evaluation-records" },
      ],
      error: null,
    });
    listObjects.mockReset().mockImplementation(async (bucket: string) => ({
      data:
        bucket === "image-q1"
          ? [
              { name: `${userId}_photo.png` },
              { name: `a0000000-0000-0000-0000-00000000000ab_other.png` },
            ]
          : [],
      error: null,
    }));
    removeObjects.mockReset().mockResolvedValue({ error: null });
    deleteAuthUser.mockReset().mockResolvedValue({ error: null });
  });

  it("removes only the user's own uploads before deleting the account", async () => {
    const result = await deleteUser();

    expect(result.status).toBe("SUCCESS");
    expect(listObjects).not.toHaveBeenCalledWith(
      "evaluation-records",
      expect.anything(),
      expect.anything(),
    );
    expect(removeObjects).toHaveBeenCalledTimes(1);
    expect(removeObjects).toHaveBeenCalledWith("image-q1", [
      `${userId}_photo.png`,
    ]);
    expect(deleteAuthUser).toHaveBeenCalledWith(userId);
    expect(removeObjects.mock.invocationCallOrder[0]).toBeLessThan(
      deleteAuthUser.mock.invocationCallOrder[0],
    );
  });

  it("keeps the account when its uploads cannot be removed", async () => {
    removeObjects.mockResolvedValue({ error: new Error("storage down") });

    const result = await deleteUser();

    expect(result.status).toBe("ERROR");
    expect(deleteAuthUser).not.toHaveBeenCalled();
  });
});

describe("sendResetPasswordLinkFromSettings", () => {
  const prevState = { email: "someone@else.com", message: "", status: "" };

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost");
    getUser.mockReset().mockResolvedValue({
      data: { user: { id: "1", email: "applicant@example.com" } },
      error: null,
    });
    resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  });

  it("passes the captcha token and only uses the signed-in user's email", async () => {
    const formData = new FormData();
    formData.set("captcha", "token");

    const result = await sendResetPasswordLinkFromSettings(prevState, formData);

    expect(result.status).toBe("SUCCESS");
    expect(resetPasswordForEmail).toHaveBeenCalledWith(
      "applicant@example.com",
      expect.objectContaining({ captchaToken: "token" }),
    );
  });

  it("sends nothing without a captcha token", async () => {
    const result = await sendResetPasswordLinkFromSettings(
      prevState,
      new FormData(),
    );

    expect(result.status).toBe("ERROR");
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });
});
