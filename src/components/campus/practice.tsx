import { Check, X } from "lucide-react";
export function ChoiceGrid({
  choices,
  pick,
  selected,
  locked = false,
  correct,
}: {
  choices: string[];
  pick: (i: number) => void;
  selected?: number;
  locked?: boolean;
  correct?: number;
}) {
  return (
    <div className="choice-grid">
      {choices.map((v, i) => (
        <button
          type="button"
          key={i}
          disabled={locked}
          className={
            correct === i ? "solution" : selected === i ? "yellow" : "sky"
          }
          onClick={() => pick(i)}
          aria-pressed={selected === i}
        >
          <b>{"ABCD"[i]}</b>
          <span>{v}</span>
          {(correct === i || (selected === i && !locked)) && (
            <Check aria-hidden="true" />
          )}
          {correct !== undefined && selected === i && correct !== i && (
            <X aria-hidden="true" />
          )}
        </button>
      ))}
    </div>
  );
}
