import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./auth.css";
import "./redesign.css";

export const metadata: Metadata = {
  title: "AstroPrism â€” Find your place in the bigger picture",
  description:
    "Explore astrology as a thoughtful space for reflection, curiosity, and a little more perspective.",
};

export const viewport: Viewport = {
  themeColor: "#173b39",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}



