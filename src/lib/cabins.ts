import { createClient } from "@/lib/supabase/server";

export type Cabin = {
  id: string;
  slug: string;
  name: string;
  nickname: string | null;
  address: string | null;
  is_bookable: boolean;
};

export type Booking = {
  id: string;
  user_id: string;
  family: string;
  start_date: string;
  end_date: string;
  notes: string | null;
  booker: { full_name: string | null } | null;
};

// Row-level security leaves out cabins this person's family can't see.
export async function getCabins(): Promise<Cabin[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cabins")
    .select("id, slug, name, nickname, address, is_bookable")
    .order("sort_order");

  if (error) throw new Error(`Could not load cabins: ${error.message}`);
  return data;
}

// Every year, so the calendar can look back at who booked before.
export async function getBookings(cabinId: string): Promise<Booking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, user_id, family, start_date, end_date, notes, booker:user_profiles(full_name)")
    .eq("cabin_id", cabinId)
    .order("start_date");

  if (error) throw new Error(`Could not load bookings: ${error.message}`);
  return data as unknown as Booking[];
}

export type CabinPage = {
  id: string;
  slug: string;
  title: string;
  body: string;
  updated_at: string | null;
  editor: { full_name: string | null } | null;
};

export async function getCabinPages(cabinId: string): Promise<CabinPage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cabin_pages")
    .select("id, slug, title, body, updated_at, editor:user_profiles(full_name)")
    .eq("cabin_id", cabinId)
    .order("sort_order");

  if (error) throw new Error(`Could not load cabin pages: ${error.message}`);
  return data as unknown as CabinPage[];
}

export type ChecklistItem = {
  id: string;
  list: "opening" | "closing";
  text: string;
  is_done: boolean;
};

export async function getChecklistItems(cabinId: string): Promise<ChecklistItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checklist_items")
    .select("id, list, text, is_done")
    .eq("cabin_id", cabinId)
    .order("created_at");

  if (error) throw new Error(`Could not load checklists: ${error.message}`);
  return data;
}
