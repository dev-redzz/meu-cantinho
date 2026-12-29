import { SignupView } from "@/components/auth/signup-view";

export const metadata = { title: "Cadastre seu espaço" };

export default async function OwnerSignup({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <SignupView sp={await searchParams} tab="proprietario" />;
}
