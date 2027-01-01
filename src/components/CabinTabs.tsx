import Link from "next/link";
import type { Cabin, CabinPage } from "@/lib/cabins";

type CabinTabsProps = {
  cabins: Cabin[];
  cabin: Cabin;
  pages: CabinPage[];
  currentPage?: string; // Left out on the calendar
};

const CabinTabs = ({ cabins, cabin, pages, currentPage }: CabinTabsProps) => (
  <>
    <nav className="cabin-tabs" aria-label="Cabins">
      {cabins.map((c) => (
        <Link
          key={c.id}
          href={`/${c.slug}`}
          className="cabin-tab"
          aria-current={c.id === cabin.id ? "true" : undefined}
        >
          <span className="cabin-tab-title">
            <span className="cabin-tab-name">{c.name}</span>
            {c.nickname && <span>&ldquo;{c.nickname}&rdquo;</span>}
          </span>
          {c.address && <span className="cabin-tab-address">{c.address}</span>}
        </Link>
      ))}
    </nav>
    <nav className="page-tabs" aria-label={cabin.name}>
      {cabin.is_bookable && (
        <Link href={`/${cabin.slug}`} aria-current={currentPage ? undefined : "page"}>
          Calendar
        </Link>
      )}
      {pages.map((page) => (
        <Link
          key={page.id}
          href={`/${cabin.slug}/${page.slug}`}
          aria-current={page.slug === currentPage ? "page" : undefined}
        >
          {page.title}
        </Link>
      ))}
    </nav>
  </>
);

export default CabinTabs;
