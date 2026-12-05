type Props = { modules: Record<string, readonly string[]> };

export default function CatalogLessonOutline({ modules }: Props) {
  return (
    <>
      {Object.entries(modules).map(([title, lessons], index) => (
        <details key={title}>
          <summary>Module {index + 1} · {title}</summary>
          <ol>{lessons.map(lesson => <li key={lesson}>{lesson}</li>)}</ol>
        </details>
      ))}
    </>
  );
}
