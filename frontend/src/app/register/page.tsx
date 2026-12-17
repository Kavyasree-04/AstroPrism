import type { Metadata } from "next";
import AuthExperience from "@/components/auth-experience";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Sign Up | AstroPrism",
  description: "Create an AstroPrism customer account and introductory consultation entitlement.",
};

export default function RegisterPage() {
  return <><SiteHeader variant="auth" /><AuthExperience mode="register" /><SiteFooter variant="auth" /></>;
}
