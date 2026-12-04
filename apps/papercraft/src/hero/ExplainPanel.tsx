import "./hero.css";

interface Props {
  title: string;
  lines: readonly string[];
}

export function ExplainPanel({ title, lines }: Props) {
  return (
    <section className="hero-explain" aria-live="polite">
      <h3>{title}</h3>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
