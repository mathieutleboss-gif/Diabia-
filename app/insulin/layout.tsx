import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Insuline",
  description: "Consigner et consulter les injections renseignées.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return children;
}
