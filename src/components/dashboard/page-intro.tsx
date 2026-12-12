export function PageIntro({ title, description, sample = false }: {
  title: string;
  description: string;
  sample?: boolean;
}) {
  return (
    <div className="page-intro">
      <h1>{title}</h1>
      <p>{description}</p>
      {sample && <span className="sample-label">Sample content</span>}
    </div>
  );
}
