import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthHeading, AuthScreen } from "@/components/auth/auth-screen";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthScreen mode="login">
      <AuthHeading title="Sign in to Sprig" subtitle="Your saved posts and conversations are waiting." />
      <AuthForm mode="login" />
    </AuthScreen>
  );
}
