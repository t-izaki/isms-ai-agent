import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

const chatComponents: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0 [&:first-child]:mt-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-2 ml-4 list-disc space-y-0.5 last:mb-0 [&:first-child]:mt-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 ml-4 list-decimal space-y-0.5 last:mb-0 [&:first-child]:mt-0">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-snug">{children}</li>,
  h1: ({ children }) => (
    <h1 className="mb-2 mt-3 border-b border-zinc-200 pb-1 text-base font-semibold first:mt-0 dark:border-zinc-600">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-3 text-sm font-semibold first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-2 text-sm font-medium first:mt-0">{children}</h3>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      className="text-blue-600 underline underline-offset-2 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-zinc-300 pl-3 text-zinc-600 dark:border-zinc-600 dark:text-zinc-400">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-zinc-200 dark:border-zinc-600" />,
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full min-w-[240px] border-collapse border border-zinc-200 text-xs dark:border-zinc-600">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-zinc-100 dark:bg-zinc-800/80">{children}</thead>,
  th: ({ children }) => (
    <th className="border border-zinc-200 px-2 py-1 text-left font-medium dark:border-zinc-600">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border border-zinc-200 px-2 py-1 align-top dark:border-zinc-600">{children}</td>
  ),
  tr: ({ children }) => <tr>{children}</tr>,
  tbody: ({ children }) => <tbody>{children}</tbody>,
  code: ({ className, children, ...props }) => {
    const isBlock = typeof className === "string" && className.includes("language-");
    if (isBlock) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="rounded bg-zinc-200/90 px-1 py-0.5 font-mono text-[0.85em] dark:bg-zinc-700/90"
        {...props}
      >
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-md border border-zinc-200 bg-zinc-900 p-2 text-xs leading-relaxed text-zinc-100 dark:border-zinc-700 dark:bg-zinc-950">
      {children}
    </pre>
  ),
};

export function ChatMarkdown({ content }: { content: string }) {
  return (
    <div className="chat-markdown text-left leading-relaxed">
      <Markdown remarkPlugins={[remarkGfm]} components={chatComponents}>
        {content}
      </Markdown>
    </div>
  );
}
