import { CodeBlock } from "@semi/ui";

// `language` picks the colours; without it the title's extension does ("app/globals.css" → css). Unknown names stay plain.
export default function CodeBlockLanguages() {
  return (
    <div className="space-y-3">
      <CodeBlock
        language="tsx"
        title="app/page.tsx"
        code={`import { Button } from "@semi/ui";

export default function Page({ count = 3 }: { count?: number }) {
  // One primary action per page
  return <Button onClick={() => save(true)}>Save {count}</Button>;
}`}
      />
      <CodeBlock language="json" title="package.json" code={`{ "name": "app", "private": true, "scripts": { "dev": "next dev" } }`} />
      <CodeBlock title="app/globals.css" code={`@import "tailwindcss";\n.card:hover { color: var(--color-body); margin: 0 1.5rem; }`} />
      <CodeBlock language="bash" code={`npm install --save-dev typescript # then\nnpx tsc --init`} />
      <CodeBlock language="python" title="main.py" code={`def total(items):\n    return sum(i.price for i in items)  # plain sum`} />
      <CodeBlock language="html" code={`<a href="/docs" class="link">Docs</a>`} />
    </div>
  );
}
