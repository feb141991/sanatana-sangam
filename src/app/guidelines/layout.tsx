import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community Guidelines | Shoonaya",
  description:
    "How we gather on Shoonaya: sincere discussion, family continuity, and respectful spiritual community standards.",
  alternates: {
    canonical: "https://www.shoonaya.com/guidelines",
  },
  openGraph: {
    title: "Community Guidelines | Shoonaya",
    description:
      "Community standards for sincere discussion, family continuity, and spiritual belonging on Shoonaya.",
    url: "https://www.shoonaya.com/guidelines",
    type: "website",
  },
};

export default function GuidelinesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
