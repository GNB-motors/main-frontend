import useMutation from '@/hooks/useMutation';
import { getUserRole } from '@/utils/session';
import { formatIst } from '@/utils/redesign/format';
import { answerFuelCase } from '@/services/FuelChecksService';
import { ANSWERS } from './fuelChecksModel';

/** "Was this theft?": the owner answers, everybody else sees the answer. */
export default function FuelCaseAnswer({ caseId, answer, onAnswered }) {
  const { mutate, data, loading, error } = useMutation((value, { signal }) =>
    answerFuelCase(caseId, value, { signal }),
  );
  const current = data?.answer ? { value: data.answer, at: data.at } : answer;
  const given = ANSWERS.find((a) => a.value === current?.value);
  const isOwner = getUserRole() === 'OWNER';

  const choose = (value) =>
    mutate(value)
      .then((saved) => saved && onAnswered?.())
      .catch(() => {});

  return (
    <section className="fck-answer" aria-label="Your answer">
      <h3>What was it?</h3>
      {given ? (
        <p>
          Answered: {given.label}
          {current.at ? `, ${formatIst(current.at, { withDate: true })}` : ''}.
        </p>
      ) : null}
      {isOwner ? (
        <div className="fck-answer-buttons">
          {ANSWERS.map((a) => (
            <button
              key={a.value}
              type="button"
              disabled={loading}
              aria-pressed={given?.value === a.value}
              onClick={() => choose(a.value)}
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : given ? null : (
        <p>The owner has not answered yet.</p>
      )}
      {error ? <p role="alert">Could not save the answer. Try again.</p> : null}
    </section>
  );
}
