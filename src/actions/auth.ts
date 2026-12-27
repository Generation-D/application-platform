"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getURL, isValidPassword, normalizeEmail } from "@/utils/helpers";
import {
  getSupabaseCookiesUtilClient,
  getSupabaseServiceRoleClient,
} from "@/supabase-utils/cookiesUtilClient";
import { createLogger } from "@/logger/logger";
import { fetch_registration_status } from "@/actions/phase";
import { messageType } from "@/components/forms/signin-form";
import { SignUpFormState } from "@/components/forms/signup-form";

const log = createLogger("actions/auth");

export async function signUpUser(
  prevState: SignUpFormState,
  formData: FormData,
) {
  const schema = z.object({
    email: z.string().transform(normalizeEmail).pipe(z.email()),
    password: z.string().min(1),
    passwordConfirmation: z.string().min(1),
    legalConfirmation: z.string(),
    captchaToken: z.string().min(1),
  });
  const signUpFormData = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    passwordConfirmation: formData.get("confirm-password"),
    legalConfirmation: formData.get("confirm-legal"),
    captchaToken: formData.get("captcha"),
  });
  if (!signUpFormData.success) {
    log.error(JSON.stringify(signUpFormData.error));
    return { message: "User Registrierung fehlgeschlagen", status: "ERROR" };
  }

  if (signUpFormData.data.legalConfirmation != "on") {
    log.debug("Legal Confirmation must be accepted");
    return {
      message: "Du musst der Datenschutzerklärung zustimmen",
      status: "ERROR",
    };
  }
  if (!isValidPassword(signUpFormData.data.password)) {
    log.debug("Password Requirements don't match");
    return {
      message:
        "Das Passwort muss mind. 1 Goßbuchstaben, mind. 1 Kleinbuchstaben, mind. 1 Zahl, mind. 1 Sonderzeichen enthalten und 8-72 Zeichen lang sein!",
      status: "ERROR",
    };
  }

  if (
    signUpFormData.data.password != signUpFormData.data.passwordConfirmation
  ) {
    log.debug("Passwords don't match");
    return { message: `Passwörter stimmen nicht überein!`, status: "ERROR" };
  }
  const registrationStatus = await fetch_registration_status();
  if (registrationStatus === "unavailable") {
    return {
      message:
        "Die Registrierung ist gerade nicht verfügbar, bitte probiere es später nocheinmal.",
      status: "ERROR",
    };
  }
  if (registrationStatus === "closed") {
    return {
      message: "Die Registrierung ist bereits geschlossen.",
      status: "ERROR",
    };
  }
  try {
    const supabase = await getSupabaseCookiesUtilClient();
    const { data: userData, error: userError } = await supabase.auth.signUp({
      email: signUpFormData.data.email,
      password: signUpFormData.data.password,
      options: {
        emailRedirectTo: `${getURL()}auth/callback`,
        captchaToken: signUpFormData.data.captchaToken,
      },
    });
    revalidatePath("/login");
    if (userError) {
      log.error(JSON.stringify(userError));
      return { message: userError.message, status: "ERROR" };
    }

    if (
      userData.user &&
      userData.user.identities &&
      userData.user.identities.length === 0
    ) {
      // Same answer as a new signup, so the form does not reveal who has applied.
      log.debug("Signup for an already registered email");
      return {
        message: `Wir haben dir eine Email geschickt!`,
        status: "SUCCESS",
      };
    }
    const supabaseAdmin = getSupabaseServiceRoleClient();
    const sendData = { userid: userData!.user!.id };
    // A repeated signup for an unconfirmed email returns the existing user, whose application may already exist.
    const { error: applicationError } = await supabaseAdmin
      .from("application_table")
      .upsert(sendData, { onConflict: "userid", ignoreDuplicates: true });
    if (applicationError) {
      log.error(JSON.stringify(applicationError));
      return {
        message: "Etwas ist schief gelaufen, bitte probiere es nocheinmal.",
        status: "ERROR",
      };
    }
    log.info(`Signed up user ${userData.user?.id}`);
    return {
      message: `Wir haben dir eine Email geschickt!`,
      status: "SUCCESS",
    };
  } catch (error) {
    log.error(JSON.stringify(error));
    return {
      message: "Etwas ist schief gelaufen, bitte probiere es nocheinmal.",
      status: "ERROR",
    };
  }
}

export async function signInUser(prevState: messageType, formData: FormData) {
  const schema = z.object({
    email: z.string().transform(normalizeEmail).pipe(z.email()),
    password: z.string().min(1),
    captchaToken: z.string().min(1),
  });
  const signInFormData = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    captchaToken: formData.get("captcha"),
  });

  if (!signInFormData.success) {
    log.error(JSON.stringify(signInFormData.error));
    return { message: "User Login fehlgeschlagen" };
  }

  try {
    const supabase = await getSupabaseCookiesUtilClient();
    const { data: userData, error: userError } =
      await supabase.auth.signInWithPassword({
        email: signInFormData.data.email,
        password: signInFormData.data.password,
        options: { captchaToken: signInFormData.data.captchaToken },
      });
    if (userError) {
      if (userError.status == 400) {
        log.debug("Invalid Login Credentials");
        log.error(userError.message);
        return { message: "Deine Login Daten sind ungültig!" };
      }
      log.error(JSON.stringify(userError));
      return { message: `Fehler: ${userError.message}` };
    }
    const { data: profileData, error: profileError } = await supabase
      .from("user_profiles_table")
      .select("isactive")
      .eq("userid", userData.user.id)
      .single();
    if (profileError) {
      log.error(JSON.stringify(profileError));
      return { message: `Fehler: ${profileError.message}` };
    }
    if (profileData && !profileData.isactive) {
      log.error(`Deactivated user ${userData.user.id} tried to log in`);
      await supabase.auth.signOut();
      return {
        message:
          "Dein User wurde deaktiviert, bitte kontaktiere uns über 'it-ressort@generation-d.org'!",
      };
    }
    revalidatePath("/");
  } catch (error) {
    log.error(JSON.stringify(error));
    return {
      message: "Etwas ist schief gelaufen. Bitte probiere es nocheinmal",
    };
  }
  redirect("/");
}

interface ForgottenPasswordFormState {
  message: string;
  status: string;
}

export async function sendResetPasswordLink(
  prevState: ForgottenPasswordFormState,
  formData: FormData,
) {
  const schema = z.object({
    email: z.string().transform(normalizeEmail).pipe(z.email()),
    captchaToken: z.string().min(1),
  });
  const resetPasswordFormData = schema.safeParse({
    email: formData.get("email"),
    captchaToken: formData.get("captcha"),
  });

  if (!resetPasswordFormData.success) {
    log.error(JSON.stringify(resetPasswordFormData.error));
    return { message: "Passwort zurücksetzen fehlgeschlagen", status: "ERROR" };
  }
  try {
    const supabase = await getSupabaseCookiesUtilClient();
    const email = resetPasswordFormData.data.email;
    const { error: PasswordResetError } =
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${getURL()}auth/callback?next=login/update-password`,
        captchaToken: resetPasswordFormData.data.captchaToken,
      });
    if (PasswordResetError) {
      log.error(JSON.stringify(PasswordResetError));
      return { message: PasswordResetError.message, status: "ERROR" };
    }
    revalidatePath("/login");
    log.info("Password reset requested");
    return {
      message: `Wenn du einen Account bei uns besitzt wurde dir ein Passwort Zurücksetzen Link gesendet!`,
      status: "SUCCESS",
    };
  } catch (error) {
    log.error(JSON.stringify(error));
    return {
      message: "Etwas ist schief gelaufen. Bitte probiere es nocheinmal",
      status: "ERROR",
    };
  }
}

async function removeUploadsOf(
  supabaseAdmin: ReturnType<typeof getSupabaseServiceRoleClient>,
  userId: string,
) {
  const { data: buckets, error: bucketError } =
    await supabaseAdmin.storage.listBuckets();
  if (bucketError) throw bucketError;
  const prefix = `${userId}_`;
  for (const bucket of buckets) {
    if (!/^(image|pdf|video)-/.test(bucket.id)) continue;
    const storage = supabaseAdmin.storage.from(bucket.id);
    const { data: objects, error: listError } = await storage.list("", {
      search: prefix,
      limit: 1000,
    });
    if (listError) throw listError;
    // search is a case-insensitive prefix match.
    const names = objects
      .map((object) => object.name)
      .filter((name) => name.startsWith(prefix));
    if (names.length === 0) continue;
    const { error: removeError } = await storage.remove(names);
    if (removeError) throw removeError;
  }
}

export async function deleteUser(): Promise<{
  message: string;
  status: string;
}> {
  try {
    const supabase = await getSupabaseCookiesUtilClient();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) {
      log.error(JSON.stringify(userError));
      return { message: userError.message, status: "ERROR" };
    }
    log.info(`Deleting user ${userData.user.id}`);
    const supabaseAdmin = getSupabaseServiceRoleClient();
    await removeUploadsOf(supabaseAdmin, userData.user.id);
    const { error: deleteUserError } =
      await supabaseAdmin.auth.admin.deleteUser(userData.user!.id);
    if (deleteUserError) {
      log.error(JSON.stringify(deleteUserError));
      return { message: deleteUserError.message, status: "ERROR" };
    }
    revalidatePath("/");
  } catch (error) {
    log.error(JSON.stringify(error));
    return {
      message: "Es ist ein Fehler aufgetreten, probiere es nocheinmal!",
      status: "ERROR",
    };
  }
  log.info("Successfully deleted User!");
  return {
    message: "Der User wurde erfolgreich gelöscht!",
    status: "SUCCESS",
  };
}

interface UpdatePasswordFormState {
  message: string;
  status: string;
}

export async function updatePassword(
  prevState: UpdatePasswordFormState,
  formData: FormData,
) {
  const schema = z.object({
    // For Implementation with Old Password Check: https://github.com/orgs/supabase/discussions/4042#discussioncomment-1707356
    //old_password: z.string().min(1),
    new_password: z.string().min(1),
    reenter_password: z.string().min(1),
  });
  const updatePasswordFormData = schema.safeParse({
    //old_password: formData.get("old_password"),
    new_password: formData.get("new_password"),
    reenter_password: formData.get("reenter_password"),
  });
  if (!updatePasswordFormData.success) {
    log.error(JSON.stringify(updatePasswordFormData.error));
    return { message: "Passwort updaten fehlgeschlagen", status: "ERROR" };
  }
  if (!isValidPassword(updatePasswordFormData.data.new_password)) {
    log.debug("Password Requirements don't match");
    return {
      message:
        "Das Passwort muss mind. 1 Goßbuchstaben, mind. 1 Kleinbuchstaben, mind. 1 Zahl, mind. 1 Sonderzeichen enthalten und 8-72 Zeichen lang sein!",
      status: "ERROR",
    };
  }
  if (
    updatePasswordFormData.data.new_password !=
    updatePasswordFormData.data.reenter_password
  ) {
    log.debug("Passwords don't match");
    return { message: "Passwörter stimmen nicht überein!", status: "ERROR" };
  }
  try {
    const supabase = await getSupabaseCookiesUtilClient();
    const { error: userError } = await supabase.auth.updateUser({
      password: updatePasswordFormData.data.new_password,
    });
    if (userError) {
      if (
        userError.message ==
        "New password should be different from the old password."
      ) {
        log.debug("Old and new Passwords have to differ.");
        return {
          message:
            "Dein neues Passwort muss sich vom vorherigen Passwort unterscheiden!",
          status: "ERROR",
        };
      }
      log.error(JSON.stringify(userError));
      return { message: userError.message, status: "ERROR" };
    }
    revalidatePath("/");
  } catch (error) {
    log.error(JSON.stringify(error));
    return {
      message: "Es ist ein Fehler aufgetreten, probiere es nocheinmal!",
      status: "ERROR",
    };
  }
  log.info("Successfully updated Password.");
  redirect("/");
}

export interface SendPasswordResetFormState {
  message: string;
  status: string;
  email: string;
}

export async function sendResetPasswordLinkFromSettings(
  prevState: SendPasswordResetFormState,
  formData: FormData,
) {
  // prevState comes from the client; only the signed-in user's own email may get a reset link.
  let email = prevState.email;
  const captchaToken = z.string().min(1).safeParse(formData.get("captcha"));
  if (!captchaToken.success) {
    log.error(JSON.stringify(captchaToken.error));
    return {
      email,
      message: "Passwort zurücksetzen fehlgeschlagen",
      status: "ERROR",
    };
  }
  try {
    const supabase = await getSupabaseCookiesUtilClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user?.email) {
      return { email, message: "Nicht angemeldet.", status: "ERROR" };
    }
    email = user.email;
    const { error: PasswordResetError } =
      await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
        redirectTo: `${getURL()}auth/callback?next=login/update-password`,
        captchaToken: captchaToken.data,
      });
    if (PasswordResetError) {
      log.error(JSON.stringify(PasswordResetError));
      return { email, message: PasswordResetError.message, status: "ERROR" };
    }
    revalidatePath("/login");
    log.info(`Password reset requested by user ${user.id}`);
    return {
      email,
      message: `Dir wurde ein Passwort Zurücksetzen Link gesendet!`,
      status: "SUCCESS",
    };
  } catch (error) {
    log.error(JSON.stringify(error));
    return {
      email,
      message: "Es ist ein Fehler aufgetreten, probiere es nocheinmal!",
      status: "ERROR",
    };
  }
}

export async function logoutAction() {
  const supabase = await getSupabaseCookiesUtilClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session) {
    await supabase.auth.signOut();
  }

  redirect("/login");
}
