import Link from "next/link";
import {GlassPanel, PageHero, PageShell} from "../components/PageShell";

export const metadata = {title:"Conditions d’utilisation", description:"Périmètre et conditions de la recette privée de Diabia."};

export default function ConditionsUtilisation() {
  return <PageShell width="max-w-4xl">
    <PageHero eyebrow="Informations" title="Conditions d’utilisation" description="Version de recette privée, destinée aux essais avec des données fictives."/>
    <GlassPanel className="space-y-4 text-sm leading-7 text-slate-700">
      <h2 className="text-xl font-semibold text-slate-950">Usage prévu</h2>
      <p>Diabia permet de noter des données, de visualiser des tendances et d’estimer les glucides d’une portion. Les calculs et les explications ont un rôle descriptif et éducatif. Pour une décision de traitement ou de dosage, suis ton protocole de soins et consulte l’équipe qui te suit.</p>
      <h2 className="text-xl font-semibold text-slate-950">Compte et fichiers</h2>
      <p>Utilise ton propre compte et protège tes identifiants. Importe uniquement des fichiers fictifs que tu es autorisé à utiliser. Garde une sauvegarde privée de tes exercices si tu souhaites les récupérer lors d’un changement de navigateur.</p>
      <p><Link className="underline" href="/privacy/">Consulter le traitement des données et les options d’export et de suppression</Link>.</p>
      <p>Les conditions applicables à une éventuelle ouverture publique restent soumises à validation.</p>
    </GlassPanel>
  </PageShell>;
}
