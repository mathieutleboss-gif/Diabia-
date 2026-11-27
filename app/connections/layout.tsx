import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Connexions",
  description: "Vérifier la disponibilité des connexions aux appareils et plateformes.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return children;
}
