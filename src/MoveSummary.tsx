export function MoveSummary({ side, san, detail }: { side: 'White' | 'Black'; san: string; detail?: string }) {
  return <p className="move-summary" role="status" aria-live="polite" title={detail || undefined}>
    <span>{side}: </span><strong>{san}</strong>
  </p>;
}
