import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mon compte",
  description: "Gérer la connexion, les sessions et les données du compte Diabia.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return children;
}
