"use client";

import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";

type CodeBlockProps = {
  code: string;
  language: string;
  filename: string;
};

export default function CodeBlock({ code, language, filename }: CodeBlockProps) {
  return (
    <div className="rounded-xl overflow-hidden border border-white/10 bg-slate-900/80">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800/50 border-b border-white/10">
        <span className="text-sm text-slate-400 font-mono">{filename}</span>
      </div>
      <div className="max-h-[500px] overflow-auto">
        <SyntaxHighlighter
          language={language}
          style={vscDarkPlus}
          customStyle={{
            margin: 0,
            padding: "1rem",
            background: "transparent",
            fontSize: "0.75rem",
            lineHeight: "1.6",
          }}
          showLineNumbers
          lineNumberStyle={{
            minWidth: "3em",
            paddingRight: "1em",
            color: "#6b7280",
            userSelect: "none",
          }}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  );
}
