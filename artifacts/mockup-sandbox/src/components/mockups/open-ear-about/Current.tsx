import type { ReactNode } from 'react';
import './_group.css';

// Extracted from the existing About page. API and routing are stubbed only here.
const photo = (name: string) => `/__mockup/images/open-ear-about/${name}`;
const useSite = () => ({ about_text: '' });
const lines = (t?: string) => (t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
function Page({ title, children }: { title: string; children: ReactNode }) {
  return <div className="oe-about-current"><header><span aria-hidden="true">‹</span><h1>{title}</h1></header>{children}</div>;
}
type Sec = { n: string; label: string; a: string; b: string; img: string; pos: string; cap: [string, string]; before: string[]; after: string[] };
const SECTIONS: Sec[] = [
  { n: '01', label: "L'esprit du grand départ", a: 'Un son fait pour écouter', b: 'plus loin.', img: 'oe-lifestyle.jpg', pos: '50% 25%', cap: ['Horizon', "L'oreille reste ouverte, l'élan continue."],
    before: ["Il y a des casques qu'on oublie et d'autres qui donnent envie de sortir. Open-Ear s'inscrit dans cette énergie : une technologie audio à oreilles libres (open-ear), pensée pour accompagner chaque séance sans couper du monde."],
    after: ["Écouter sa musique tout en gardant l'oreille sur ce qui se passe autour de soi : c'est l'idée simple qui guide l'univers Open-Ear, entre sport, mouvement et envie de progresser, un jour après l'autre."] },
  { n: '02', label: 'Un confort qui se fait oublier', a: 'Un clip léger,', b: 'sans détour.', img: 'oe-studio.jpg', pos: '50% 50%', cap: ['Présence', 'Une ligne reconnaissable, un port discret.'],
    before: [],
    after: ["L'audio à oreilles libres ne se loge pas dans le conduit auditif. Le son est diffusé près de l'oreille, ce qui laisse passer les bruits de l'environnement et rend le port plus naturel pendant l'effort.", "Cette discrétion change la façon d'écouter : on enchaîne les kilomètres, les morceaux et les séances sans y penser, avec la sensation d'un équipement qui suit le rythme au lieu de le ralentir."] },
  { n: '03', label: 'Le sentier en grand', a: "L'élan des longues sorties,", b: 'pas à pas.', img: 'oe-dark.jpg', pos: '50% 50%', cap: ['Distance', 'Chaque horizon appelle le suivant.'],
    before: ["Les longues sorties ont leur propre langage : les kilomètres qui défilent, les paysages qui changent et le cap que l'on garde en tête. Sur un sentier, entendre le vent, les pas et les autres usagers fait partie de l'expérience."],
    after: ["On aime cette image de mouvement franche et généreuse : une musique qui accompagne sans isoler, et un souffle qui reste en lien avec le terrain. Tout commence par un départ ; la régularité, elle, se construit au fil du trajet."] },
  { n: '04', label: 'Au cœur du quotidien', a: "La force de l'", b: 'habitude.', img: 'oe-lifestyle.jpg', pos: '50% 50%', cap: ['Engagement', "Concret, de l'énergie, du mouvement."],
    before: [],
    after: ["À vélo, en ville ou en salle, les journées ne se ressemblent pas. Rester attentif à la circulation tout en profitant de ses morceaux fait partie de ce que l'audio open-ear met en avant.", "Open-Ear réunit votre compte, vos produits et votre équipe au même endroit, avec un règlement et un service client à portée de main. Consultez-les à tout moment pour avancer en confiance."] },
];
export function Current() {
  const t = lines(useSite().about_text);
  return (<Page title="À propos de nous"><div className="ab" data-testid="text-about">
    {t.length > 0 ? <div style={{ paddingTop: 12 }}>{t.map((l, i) => <p key={i}>{l}</p>)}</div>
      : SECTIONS.map((s) => <section key={s.n}>
        <div className="about-overline">{s.n === '01' ? <b>OPENI</b> : <span>{s.n}</span>}<i /><span>{s.label}</span></div>
        <h2>{s.a} <em>{s.b}</em></h2>
        {s.before.map((x, i) => <p key={i}>{x}</p>)}
        <figure><img src={photo(s.img)} alt={s.cap[0]+' : écouteurs open-ear à clip'} style={{ objectPosition: s.pos }} /><figcaption><b>{s.n} / {s.cap[0]}</b><span>{s.cap[1]}</span></figcaption></figure>
        {s.after.map((x, i) => <p key={i}>{x}</p>)}</section>)}
  </div></Page>);
}
