import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";
import "./workspace.css";
import ClientShell from "./ClientShell";
import { origin } from "@/lib/site";
export const metadata = {
  metadataBase: new URL(origin),
  title: "SarasAI | Study workspace",
  robots: { index: false, follow: false },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
      : {},
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('appearance')||'system'}catch{}",
          }}
        />
      </head>
      <body className="min-h-screen bg-[#F5F3EC] text-[#111218] antialiased flex flex-col relative selection:bg-[#B8FF3D] selection:text-[#111218]">
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <ClientShell>{children}</ClientShell>
      </body>
    </html>
  );
}
