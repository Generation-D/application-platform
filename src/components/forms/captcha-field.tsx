"use client";

import { useEffect, useRef } from "react";

import { Turnstile, TurnstileInstance } from "@marsidev/react-turnstile";

export default function CaptchaField({
  token,
  onTokenChange,
  actionState,
}: Readonly<{
  token: string;
  onTokenChange: (token: string) => void;
  actionState: unknown;
}>) {
  const ref = useRef<TurnstileInstance>(null);
  const handledState = useRef(actionState);

  // Tokens are single-use, so every answered submit needs a new one.
  useEffect(() => {
    if (handledState.current === actionState) return;
    handledState.current = actionState;
    onTokenChange("");
    ref.current?.reset();
  }, [actionState, onTokenChange]);

  const renew = () => {
    onTokenChange("");
    ref.current?.reset();
  };

  return (
    <>
      <div className="flex justify-center mx-auto">
        <Turnstile
          ref={ref}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
          onSuccess={onTokenChange}
          onExpire={renew}
          onError={renew}
          options={{
            theme: "light",
            language: "de",
          }}
        />
      </div>
      <input type="hidden" name="captcha" value={token} />
    </>
  );
}
