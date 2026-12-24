"use client";

import { useEffect, useState } from "react";

import { useActionState } from "react";

import { sendResetPasswordLinkFromSettings } from "@/actions/auth";

import { SubmitButton } from "../submitButton";
import CaptchaField from "./captcha-field";

export default function SendPasswordResetForm({ email }: { email: string }) {
  const initialState = {
    email: email,
    message: "",
    status: "",
  };
  const [state, formAction] = useActionState(
    sendResetPasswordLinkFromSettings,
    initialState,
  );
  const [timer, setTimer] = useState(0);
  const [captchaToken, setCaptchaToken] = useState("");
  useEffect(() => {
    let countdown: NodeJS.Timeout;

    if (timer > 0) {
      countdown = setTimeout(() => setTimer(timer - 1), 1000);
    }
    return () => clearTimeout(countdown);
  }, [timer]);

  const handleSubmit = () => {
    setTimer(30);
  };

  const buttonVisible = timer <= 0;

  return (
    <form action={formAction} onSubmit={handleSubmit} className="space-y-6">
      <div
        className={`italic ${
          state?.status == "SUCCESS" ? "text-green-600" : "text-red-600"
        }`}
      >
        {state?.message}
      </div>
      <CaptchaField
        token={captchaToken}
        onTokenChange={setCaptchaToken}
        actionState={state}
      />
      <div>
        {!buttonVisible ? (
          <p>Erneut senden erst in {timer}s möglich!</p>
        ) : captchaToken ? (
          <SubmitButton
            text={`${
              state?.message == "" ? "Link senden" : "Link erneut senden"
            }`}
            expanded={false}
          />
        ) : null}
      </div>
    </form>
  );
}
