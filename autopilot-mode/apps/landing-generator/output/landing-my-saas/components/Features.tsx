export function Features() {
  const features = ["One-click deploy","Templates","Analytics","Slack alerts"];
  if (features.length === 0) return null;
  return (
    <section className="py-16 px-4 border-t">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-2xl font-semibold mb-8 text-center">Features</h2>
        <ul className="grid gap-4 md:grid-cols-2 list-disc list-inside">
          {features.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
