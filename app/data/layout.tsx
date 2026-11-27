import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mes données",
  description: "Consulter les options de stockage et de sauvegarde Diabia.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return children;
}
