import Link from "next/link";
import { notFound } from "next/navigation";
import { pages, publicMeta } from "@/lib/site";
type Props = { params: { slug: string } };
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}
function entry(slug: string) {
  if (!Object.hasOwn(pages, slug)) notFound();
  return pages[slug];
}
export function generateMetadata({ params: { slug } }: Props) {
  const [title, description] = entry(slug);
  return publicMeta("/info/" + slug, title + " | SarasAI", description);
}
export default function Info({ params: { slug } }: Props) {
  const [title, description, detail] = entry(slug);
  return (
    <article className="mx-auto max-w-3xl p-6 py-16 space-y-6 leading-relaxed">
      <nav aria-label="Breadcrumb">
        <Link href="/">SarasAI</Link> / {title}
      </nav>
      <h1 className="text-4xl font-bold">{title}</h1>
      <p>{description}</p>
      <p>{detail}</p>
      {slug === "support" ? (
        <a
          className="underline"
          href="https://github.com/badgujarkunal93-blip/sarasai"
        >
          Project repository
        </a>
      ) : (
        <Link className="underline" href="/notebook">
          Open Notebook Studio
        </Link>
      )}
      <nav
        aria-label="Information"
        className="flex flex-wrap gap-5 border-t pt-6"
      >
        {Object.entries(pages).map(
          ([key, [name]]) =>
            key !== slug && (
              <Link key={key} href={"/info/" + key}>
                {name}
              </Link>
            ),
        )}
      </nav>
    </article>
  );
}
