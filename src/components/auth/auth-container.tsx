"use client";

import { useState } from "react";
import type { RegistrationStatus } from "@/actions/phase";
import SignInForm from "../forms/signin-form";
import SignUpForm from "../forms/signup-form";

interface AuthContainerProps {
  registrationStatus: RegistrationStatus;
}

export default function AuthContainer({
  registrationStatus,
}: Readonly<AuthContainerProps>) {
  const [isSignIn, setIsSignIn] = useState(true);
  const signUpPossible = registrationStatus === "open";

  return (
    <div className="max-w-md w-full mx-auto p-6 bg-white rounded-lg shadow-lg">
      {registrationStatus === "unavailable" && (
        <div className="mb-6 text-center text-sm text-gray-600 bg-gray-50 p-4 rounded">
          Die Registrierung ist gerade nicht verfügbar. Bitte lade die Seite in
          ein paar Minuten neu und probiere es nocheinmal. Der Login ist
          weiterhin möglich!
        </div>
      )}
      {registrationStatus === "closed" && (
        <div className="mb-6 text-center text-sm text-gray-600 bg-gray-50 p-4 rounded">
          Die erste Bewerbungsphase ist bereits vorbei und es können keine
          weiteren Accounts erstellt werden. Wir freuen uns auf Eure Bewerbung
          im kommenden Jahr. Für weitere Informationen bitte besucht unsere
          Webseite. Der Login ist weiterhin möglich!
        </div>
      )}
      <div className="flex justify-center mb-6">
        <div className="grid grid-cols-2 w-full gap-2">
          <button
            onClick={() => setIsSignIn(true)}
            className={`py-2 px-4 text-center rounded-lg transition-colors ${
              isSignIn
                ? "bg-primary text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer"
            }`}
          >
            Anmelden
          </button>
          <button
            onClick={() => signUpPossible && setIsSignIn(false)}
            disabled={!signUpPossible}
            className={`py-2 px-4 text-center rounded-lg transition-colors ${
              !isSignIn && signUpPossible
                ? "bg-primary text-white"
                : !signUpPossible
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer"
            }`}
            title={
              !signUpPossible
                ? "Die Registrierung ist derzeit nicht möglich"
                : ""
            }
          >
            Registrieren
          </button>
        </div>
      </div>

      <div className="mt-6">
        {isSignIn || !signUpPossible ? <SignInForm /> : <SignUpForm />}
      </div>
    </div>
  );
}
