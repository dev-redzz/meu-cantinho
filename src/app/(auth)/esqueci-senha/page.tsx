import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/register-forms";

export const metadata = { title: "Recuperar senha" };

export default function ForgotPage() {
  return (
    <AuthShell title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha">
      <ForgotForm />
    </AuthShell>
  );
}
