import { notFound } from "next/navigation";
import { getCabinPages, getCabins, getChecklistItems } from "@/lib/cabins";
import CabinTabs from "@/components/CabinTabs";
import CabinInfo from "@/views/CabinInfo";
import OpeningClosing from "@/views/OpeningClosing";

type PageProps = { params: Promise<{ cabin: string; page: string }> };

export default async function Page({ params }: PageProps) {
  const { cabin: cabinSlug, page: pageSlug } = await params;
  const cabins = await getCabins();
  const cabin = cabins.find((c) => c.slug === cabinSlug);
  if (!cabin) notFound();

  const pages = await getCabinPages(cabin.id);
  const page = pages.find((p) => p.slug === pageSlug);
  if (!page) notFound();

  return (
    <div className="container container--wide">
      <div className="main">
        <CabinTabs cabins={cabins} cabin={cabin} pages={pages} currentPage={page.slug} />
        {page.slug === "opening-closing" ? (
          <OpeningClosing
            key={page.id}
            page={page}
            cabinId={cabin.id}
            items={await getChecklistItems(cabin.id)}
          />
        ) : (
          <CabinInfo key={page.id} page={page} />
        )}
      </div>
    </div>
  );
}
