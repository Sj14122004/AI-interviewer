import { useState } from "react";
import CodePanel from "./CodePanel";

const BUG_LINE = 3;
const sample = {
  repo: "example-shop",
  path: "cart.js",
  startLine: 1,
  lines: [
    "function cartTotal(items, coupon) {",
    "  let total = 0;",
    "  for (let i = 0; i <= items.length; i++) {",
    "    total += items[i].price * items[i].quantity;",
    "  }",
    "  if (coupon && coupon.isActive) {",
    "    total -= total * (coupon.percent / 100);",
    "  }",
    "  return total;",
    "}",
  ],
};

export default function BugTeaser() {
  const [line, setLine] = useState<number | null>(null);
  const found = line === BUG_LINE;

  return (
    <section className="bug" id="broken-code">
      <div className="bug-text">
        <h2>The Broken Code Round</h2>
        <p>
          The interviewer takes a file from your own GitHub, changes one line in a copy and
          puts it on screen. You find the bug and explain the fix out loud. Your repository
          is never touched.
        </p>
        <p className="bug-result" role="status">
          {line === null && <>Try it here. One of these lines has a bug. Click the one you think is wrong.</>}
          {line !== null && !found && <>Line {line} is fine. Follow the loop one step at a time and watch where it stops.</>}
          {found && <><strong>You found it.</strong> The loop runs once too often and reads an item that isn't there, so it crashes. Changing &lt;= to &lt; fixes it.</>}
        </p>
      </div>
      <CodePanel code={sample} selected={line} onSelect={setLine} bugLine={found ? BUG_LINE : undefined} />
    </section>
  );
}
