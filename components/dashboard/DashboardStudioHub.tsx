// Keep old dashboard deep links usable while each notebook has its own page.
import { redirect } from "next/navigation";
export function redirectStudio(
  params: Record<string, string | string[] | undefined>,
) {
  const { video, notebook, tab } = params;
  if (typeof video === "string" && video)
    redirect("/notebook?video=" + encodeURIComponent(video));
  if (typeof notebook === "string" && notebook)
    redirect("/notebook?id=" + encodeURIComponent(notebook));
  if (tab === "notebook" || tab === "modules") redirect("/notebook");
  if (tab === "video") redirect("/notebook?kind=video");
}
