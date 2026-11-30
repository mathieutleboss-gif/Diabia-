import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analyse IA · simulation",
  description: "Explorer des explications fictives sur les tendances et les glucides.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return children;
}
