import Link from "next/link";
import { KIND_WORDS, ownerKey, ownerName, ownerSlug, type Owners } from "@/lib/owners";

/** The largest owners by name, each leading to everything else they hold. */
export function NamedOwners({ owners }: { owners: Owners }) {
  const outside = owners.holders.filter((h) => h.kind !== "promoter").slice(0, 10);
  const inside = owners.holders.filter((h) => h.kind === "promoter").slice(0, 5);
  if (!outside.length && !inside.length) return null;
  const change = (h: (typeof outside)[number]) => { const d = h.was === null ? null : Number((h.pct - h.was).toFixed(2)); return d === null ? (owners.before ? "New" : "—") : d === 0 ? "No change" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`; };
  const block = (title: string, rows: typeof outside) => rows.length > 0 && (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">{title}</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Name</th><th className="num">Holds</th><th className="num">In a quarter</th></tr></thead>
          <tbody>
            {rows.map((h) => (
              <tr key={ownerKey(h.name)}>
                <td className="!whitespace-normal"><Link prefetch={false} href={`/investors/${ownerSlug(ownerName(h.name, h.kind))}`} className="font-medium hover:underline">{h.name}</Link>{h.kind !== "promoter" && <span className="block t-caption">{KIND_WORDS[h.kind]}</span>}</td>
                <td className="num font-medium">{h.pct.toFixed(2)}%</td>
                <td className="num whitespace-nowrap">{change(h)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
  return (
    <div>
      <div className="grid items-start gap-4 lg:grid-cols-2">{block("Largest outsiders", outside)}{block("Largest promoters", inside)}</div>
      <p className="mt-2 t-caption">Outsiders are named from 1%. Open a name to see what else they own.{owners.gone.length > 0 && ` No longer named: ${owners.gone.slice(0, 4).map((g) => `${g.name} (had ${g.was.toFixed(2)}%)`).join(", ")}.`}</p>
    </div>
  );
}
