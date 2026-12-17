import { FileCode } from "lucide-react";

export type CodeOnScreen = {
  repo: string;
  path: string;
  startLine: number;
  lines: string[];
};

type CodePanelProps = {
  code: CodeOnScreen;
  // With onSelect, each line is a button the candidate can point at.
  selected?: number | null;
  onSelect?: (line: number) => void;
  bugLine?: number;
};

export default function CodePanel({ code, selected, onSelect, bugLine }: CodePanelProps) {
  return (
    <figure className="code">
      <figcaption>
        <FileCode size={18} aria-hidden />
        <strong>{code.path}</strong>
        <span>{code.repo}</span>
      </figcaption>
      <ol>
        {code.lines.map((text, index) => {
          const number = code.startLine + index;
          const line = (
            <>
              <span className="code-number">{number}</span>
              <code>{text || " "}</code>
            </>
          );
          const look = number === bugLine ? "code-bug" : number === selected ? "code-selected" : "";

          return (
            <li key={number} className={look}>
              {onSelect ? (
                <button type="button" aria-pressed={number === selected} onClick={() => onSelect(number)}>{line}</button>
              ) : (
                <div>{line}</div>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
