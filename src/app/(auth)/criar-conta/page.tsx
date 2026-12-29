import { SignupView } from "@/components/auth/signup-view";

export const metadata = { title: "Criar conta" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <SignupView sp={sp} tab={sp.tipo === "proprietario" ? "proprietario" : "cliente"} />;
}
