import { notFound, redirect } from "next/navigation";
import { getBookings, getCabinPages, getCabins } from "@/lib/cabins";
import { easternNow } from "@/lib/dates";
import CabinTabs from "@/components/CabinTabs";
import BookingCalendar from "@/views/BookingCalendar";

type PageProps = { params: Promise<{ cabin: string }> };

export default async function Page({ params }: PageProps) {
  const { cabin: slug } = await params;
  const cabins = await getCabins();
  const cabin = cabins.find((c) => c.slug === slug);
  if (!cabin) notFound();

  const pages = await getCabinPages(cabin.id);

  // Cabins without a calendar open on their first info page.
  if (!cabin.is_bookable) {
    if (!pages[0]) notFound();
    redirect(`/${cabin.slug}/${pages[0].slug}`);
  }

  const now = easternNow();
  const bookings = await getBookings(cabin.id, now.slice(0, 4));

  return (
    <div className="container container--wide">
      <div className="main">
        <CabinTabs cabins={cabins} cabin={cabin} pages={pages} />
        <BookingCalendar cabinId={cabin.id} bookings={bookings} now={now} />
      </div>
    </div>
  );
}
