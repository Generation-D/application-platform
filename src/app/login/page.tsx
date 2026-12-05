import { connection } from "next/server";

import { fetch_first_phase_over } from "@/actions/phase";
import { LoginComponent } from "@/components/login";

export default async function Login() {
  // The deadline must be checked per request, not frozen into the build.
  await connection();
  const signUpPossible = await fetch_first_phase_over();
  return <LoginComponent signUpPossible={signUpPossible} />;
}
