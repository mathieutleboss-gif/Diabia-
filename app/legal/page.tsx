import Link from "next/link";
import {GlassPanel, PageHero, PageShell} from "../components/PageShell";

export const metadata = {title:"Mentions légales", description:"Informations sur l’édition et les sources de Diabia."};

export default function MentionsLegales() {
  return <PageShell width="max-w-4xl">
    <PageHero eyebrow="Informations" title="Mentions légales" description="Informations relatives à la recette privée de Diabia."/>
    <div className="space-y-5">
      <GlassPanel>
        <h2 className="text-xl font-semibold">Édition et hébergement</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">L’identité de l’éditeur, le contact professionnel, les coordonnées de l’hébergeur définitif et le contact pour les droits seront renseignés après validation par le porteur du projet, avant l’ouverture au public.</p>
      </GlassPanel>
      <GlassPanel>
        <h2 className="text-xl font-semibold">Sources et droits</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">Le calculateur utilise la <a className="underline" href="https://doi.org/10.57745/RDMHWY">table Ciqual 2025 de l’Anses</a> sous Licence Ouverte 2.0. Les photographies conservent les licences indiquées dans leurs <a className="underline" href="/foods/CREDITS.md">crédits</a>.</p>
        <p className="mt-4 text-sm"><Link className="underline" href="/terms/">Conditions d’utilisation</Link> · <Link className="underline" href="/privacy/">Confidentialité</Link></p>
      </GlassPanel>
    </div>
  </PageShell>;
}
