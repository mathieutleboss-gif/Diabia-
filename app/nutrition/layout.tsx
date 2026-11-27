import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Alimentation et glucides",
  description: "Rechercher un aliment Ciqual et estimer les glucides d’une portion.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return children;
}
