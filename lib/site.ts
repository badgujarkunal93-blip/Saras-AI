import type { Metadata } from "next";
export const origin = "https://saras-ai-tan.vercel.app";
export const preview = process.env.VERCEL_ENV === "preview";
export const pages: Record<string, [string, string, string]> = {
  about: [
    "About SarasAI",
    "SarasAI is an AI study assistant for students who want to turn videos and documents into notes, quizzes and flashcards.",
    "Start with one lesson. Write down what you remember before opening the generated questions, then check mistakes against the source.",
  ],
  help: [
    "Notebook help",
    "Learn how to start a notebook, add study material and check generated answers.",
    "Open Notebook Studio and create a notebook. Add a PDF or a supported video link. Ask about one section at a time. If processing fails, check that the PDF contains selectable text or try a video with captions.",
  ],
  privacy: [
    "Privacy policy",
    "SarasAI stores study material and conversations to support notebook features. AI requests may send relevant excerpts to external model providers.",
    "Shared titles and descriptions can appear outside your room. Keep personal details out of them. Provider retention, model training practices and deletion timelines remain unconfirmed. Avoid uploading sensitive information.",
  ],
  terms: [
    "Terms of service",
    "Use SarasAI for study with materials you have permission to process.",
    "Follow your institution’s assessment rules. Verify generated answers before relying on them. These interim guidelines await formal review.",
  ],
  cookies: [
    "Cookie policy",
    "Session cookies identify your workspace. Browser storage remembers preferences such as your theme.",
    "Clearing cookies can disconnect you from guest work. It does not delete server records.",
  ],
  use: [
    "Acceptable use",
    "Only upload content you are entitled to share and process.",
    "Do not submit private records belonging to others, bypass access controls or use generated answers to cheat.",
  ],
  ai: [
    "AI limitations",
    "Generated explanations, citations and quiz answers can contain errors.",
    "Compare claims with the original page or video timestamp. Ask your instructor when sources disagree.",
  ],
  accessibility: [
    "Accessibility statement",
    "Use Tab to reach the skip link and Enter to move to the main content.",
    "Enable reduced motion in your device settings to limit animation. Keyboard and screen reader testing is ongoing.",
  ],
  support: [
    "Contact and support",
    "Report technical problems with the page name, browser and steps to reproduce them.",
    "The project repository is public. Never post private documents, account details or tokens. A private support address has yet to be confirmed.",
  ],
  deletion: [
    "Data deletion",
    "Removing a notebook and clearing browser data are separate actions.",
    "Use the notebook delete control where available. Account deletion, backup removal and provider deletion procedures are pending confirmation.",
  ],
};
export const paths = ["/", ...Object.keys(pages).map((k) => "/info/" + k)];
export function publicMeta(
  path: string,
  title: string,
  description: string,
): Metadata {
  const url = origin + path,
    images = [origin + "/share"];
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: !preview, follow: !preview },
    openGraph: {
      title,
      description,
      url,
      images,
      type: "website",
      siteName: "SarasAI",
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
