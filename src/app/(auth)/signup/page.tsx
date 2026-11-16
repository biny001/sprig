import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthHeading, AuthScreen } from "@/components/auth/auth-screen";

export const metadata: Metadata = { title: "Join free" };

export default function SignupPage() {
  return (
    <AuthScreen mode="signup">
      <AuthHeading title="Join Sprig" subtitle="Save posts and join the conversation. Free." />
      <AuthForm mode="signup" />
    </AuthScreen>
  );
}
