import { beforeEach, describe, expect, it, vi } from "vitest";

const signUp = vi.fn();
const getUser = vi.fn();
const resetPasswordForEmail = vi.fn();
const fetchRegistrationStatus = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/supabase-utils/cookiesUtilClient", () => ({
  getSupabaseCookiesUtilClient: async () => ({
    auth: { signUp, getUser, resetPasswordForEmail },
  }),
  getSupabaseServiceRoleClient: vi.fn(),
}));
vi.mock("@/actions/phase", () => ({
  fetch_registration_status: fetchRegistrationStatus,
}));
vi.mock("@/components/forms/signin-form", () => ({ messageType: {} }));
vi.mock("@/components/forms/signup-form", () => ({}));

const { sendResetPasswordLinkFromSettings, signUpUser } =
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
