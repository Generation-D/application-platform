import { beforeEach, describe, expect, it, vi } from "vitest";

const signUp = vi.fn();
const fetchRegistrationStatus = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/supabase-utils/cookiesUtilClient", () => ({
  getSupabaseCookiesUtilClient: async () => ({ auth: { signUp } }),
  getSupabaseServiceRoleClient: vi.fn(),
}));
vi.mock("@/actions/phase", () => ({
  fetch_registration_status: fetchRegistrationStatus,
}));
vi.mock("@/components/forms/signin-form", () => ({ messageType: {} }));
vi.mock("@/components/forms/signup-form", () => ({}));

const { signUpUser } = await import("@/actions/auth");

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
