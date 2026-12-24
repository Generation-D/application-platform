import { connection } from "next/server";

import { fetch_registration_status } from "@/actions/phase";
import { LoginComponent } from "@/components/login";

export default async function Login() {
  await connection();
  const registrationStatus = await fetch_registration_status();
  return <LoginComponent registrationStatus={registrationStatus} />;
}
