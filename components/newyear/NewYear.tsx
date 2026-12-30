import { YearTurn } from "@/components/newyear/YearTurn";
import { getYearTurn } from "@/lib/new-year-data";

/** The turn of the year, for the week it lasts. Nothing at all on any other day. */
export async function NewYear({ className, film }: { className?: string; film?: boolean }) {
  const turn = await getYearTurn();
  return turn && <YearTurn turn={turn} film={film} className={className} />;
}
