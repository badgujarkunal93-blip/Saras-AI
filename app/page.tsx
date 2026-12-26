import Landing from "./landing/page";
import { origin, publicMeta } from "@/lib/site";
const description =
  "Turn videos and PDFs into study notes, quizzes and flashcards with SarasAI, an AI notebook and study assistant for students.";
export const metadata = publicMeta(
  "/",
  "SarasAI | AI notebook and study assistant for students",
  description,
);
const schema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "SarasAI", url: origin },
    {
      "@type": "WebApplication",
      name: "SarasAI",
      url: origin,
      description,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web browser",
    },
  ],
};
export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <Landing />
    </>
  );
}
