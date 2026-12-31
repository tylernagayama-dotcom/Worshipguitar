import { formatTime, type PhraseSpan } from "../music/songModel";
import { Icon } from "./controls";

type Props = {
  phrases: PhraseSpan[];
  index: number;
  /** This phrase is chosen and looping. */
  looping: boolean;
  onSelect: (index: number) => void;
  onLoop: (on: boolean) => void;
};

export function PhraseCard({ phrases, index, looping, onSelect, onLoop }: Props) {
  const phrase = phrases[index];
  if (!phrase) return null;
  return (
    <section className="phrase" aria-label="Phrase">
      <div className="phrase-text">
        <p className="phrase-count" data-testid="phrase-count">
          Phrase {index + 1} of {phrases.length}
          <span> · {formatTime(phrase.startTime)}–{formatTime(phrase.endTime)}</span>
        </p>
        <h2>{phrase.title}</h2>
        <p className="phrase-tip">{phrase.tip}</p>
        {phrase.techniques.length > 0 && (
          <ul className="techniques" aria-label="Techniques">
            {phrase.techniques.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="phrase-controls">
        <button type="button" className="icon-button" aria-label="Previous phrase" disabled={index === 0} onClick={() => onSelect(index - 1)}>
          <Icon name="previous" />
        </button>
        <button type="button" className="icon-button" aria-label="Next phrase" disabled={index === phrases.length - 1} onClick={() => onSelect(index + 1)}>
          <Icon name="next" />
        </button>
        <button type="button" className="button loop" aria-pressed={looping} onClick={() => onLoop(!looping)}>
          <Icon name="repeat" />
          Loop phrase
        </button>
      </div>
    </section>
  );
}
