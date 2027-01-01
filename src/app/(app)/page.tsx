import { redirect } from "next/navigation";
import { getCabins } from "@/lib/cabins";

// The site opens on the first cabin's calendar.
export default async function Page() {
  const [first] = await getCabins();
  if (!first) {
    return (
      <div className="container main">
        <p className="muted">No cabins to show yet.</p>
      </div>
    );
  }
  redirect(`/${first.slug}`);
}
