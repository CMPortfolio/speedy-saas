/** The attribution OpenStreetMap's licence asks for wherever its data is shown. */
export function OsmCredit({ className }: { className?: string }) {
  return (
    <p className={className ?? 'text-sm text-muted'}>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-tap items-center underline underline-offset-4"
      >
        Map data © OpenStreetMap contributors
      </a>
    </p>
  );
}
