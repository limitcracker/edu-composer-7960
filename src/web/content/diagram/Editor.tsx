import { useState } from "react";
import type { EditorProps } from "../../lib/types";
import type { DiagramConfig } from "./types";
import { DiagramViewer } from "./Viewer";

const EXAMPLES: { label: string; code: string }[] = [
  {
    label: "Flowchart",
    code: `flowchart TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Do something]
    B -->|No| D[Do something else]
    C --> E[End]
    D --> E`,
  },
  {
    label: "Sequence",
    code: `sequenceDiagram
    participant Alice
    participant Bob
    Alice->>Bob: Hello Bob!
    Bob-->>Alice: Hi Alice!
    Alice->>Bob: How are you?
    Bob-->>Alice: Great, thanks!`,
  },
  {
    label: "Class",
    code: `classDiagram
    Animal <|-- Dog
    Animal <|-- Cat
    class Animal {
      +String name
      +makeSound()
    }
    class Dog {
      +fetch()
    }
    class Cat {
      +purr()
    }`,
  },
  {
    label: "ER Diagram",
    code: `erDiagram
    STUDENT ||--o{ ENROLLMENT : has
    COURSE ||--o{ ENROLLMENT : contains
    STUDENT {
      int id
      string name
    }
    COURSE {
      int id
      string title
    }`,
  },
  {
    label: "Pie Chart",
    code: `pie title Votes
    "Cats" : 45
    "Dogs" : 30
    "Birds" : 25`,
  },
  {
    label: "Mindmap",
    code: `mindmap
  root((Topic))
    Subtopic A
      Detail 1
      Detail 2
    Subtopic B
      Detail 3`,
  },
];

export function DiagramEditor({ config, onChange }: EditorProps<DiagramConfig>) {
  const [tab, setTab] = useState<"edit" | "preview">("edit");

  return (
    <div className="space-y-3">
      {/* Caption */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Caption
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
          placeholder="Optional caption…"
          value={config.caption}
          onChange={(e) => onChange({ ...config, caption: e.target.value })}
        />
      </div>

      {/* Templates */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Templates
        </label>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={() => onChange({ ...config, code: ex.code })}
              className="px-2.5 py-1 text-xs font-medium rounded-lg border border-gray-200 bg-gray-50 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* Editor / Preview tabs */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Mermaid Code
          </label>
          <div className="flex rounded-lg overflow-hidden border border-gray-200 text-xs">
            <button
              onClick={() => setTab("edit")}
              className={`px-2.5 py-1 font-medium transition-colors ${tab === "edit" ? "bg-blue-500 text-white" : "bg-white text-gray-500 hover:bg-gray-50"}`}
            >
              Edit
            </button>
            <button
              onClick={() => setTab("preview")}
              className={`px-2.5 py-1 font-medium transition-colors ${tab === "preview" ? "bg-blue-500 text-white" : "bg-white text-gray-500 hover:bg-gray-50"}`}
            >
              Preview
            </button>
          </div>
        </div>

        {tab === "edit" ? (
          <textarea
            className="w-full px-3 py-2.5 text-xs font-mono border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 resize-y bg-gray-50"
            rows={12}
            placeholder={"flowchart TD\n  A[Start] --> B[End]"}
            value={config.code}
            onChange={(e) => onChange({ ...config, code: e.target.value })}
            spellCheck={false}
          />
        ) : (
          <div className="border border-gray-200 rounded-lg p-3 bg-white min-h-[160px]">
            <DiagramViewer config={config} />
          </div>
        )}
        <p className="mt-1 text-[11px] text-gray-400">
          Uses{" "}
          <a
            href="https://mermaid.js.org/syntax/flowchart.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:underline"
          >
            Mermaid
          </a>{" "}
          syntax — flowchart, sequence, class, ER, pie, mindmap, and more.
        </p>
      </div>
    </div>
  );
}
