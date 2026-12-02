export default function ProgressBars({ title, rows, max }: {
  title: string; rows: { label: string; count: number }[]; max: number;
}) {
  return <figure className="progress-bars">
    <figcaption>{title}</figcaption>
    <ul>{rows.map(row => <li key={row.label}>
      <span>{row.label}</span><strong>{row.count}</strong>
      <progress aria-label={row.label} value={row.count} max={Math.max(1, max)} />
    </li>)}</ul>
  </figure>;
}
