import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sate Cha",
  description: "Reported risk for women across Yangon wards",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
