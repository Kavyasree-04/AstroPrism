import type { Metadata } from "next";
import AuthExperience from "@/components/auth-experience";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Login | AstroPrism",
  description: "Sign in to manage your AstroPrism account and consultation requests.",
};

export const instant = false;

export default function LoginPage() {
  return <><SiteHeader variant="auth" /><AuthExperience mode="login" /><SiteFooter variant="auth" /></>;
}
