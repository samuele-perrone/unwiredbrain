export function Loading() {
  return (
    <div className="flex flex-col gap-3 animate-pulse" aria-label="Loading">
      <div className="h-3 w-24 rounded bg-wash" />
      <div className="h-8 w-48 rounded bg-wash" />
      <div className="h-32 rounded-2xl bg-wash" />
      <div className="h-32 rounded-2xl bg-wash" />
    </div>
  );
}
