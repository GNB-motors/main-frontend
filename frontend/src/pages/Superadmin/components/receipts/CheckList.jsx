import { checkName } from './receiptFlags';

const resultOf = (check) => {
  if (check.bad) return { text: 'Needs a look', tone: 'bad' };
  if (check.unknown) return { text: 'Could not check', tone: 'none' };
  return { text: 'Passed', tone: 'ok' };
};

/** Every check the server ran, in plain words, with what it found. */
const CheckList = ({ rows }) => (
  <ul className="rv-checks">
    {rows.map((check) => {
      const result = resultOf(check);
      return (
        <li key={check.name}>
          <span className="rv-checks__name">{checkName(check.name)}</span>
          <span className={`rv-diff rv-diff--${result.tone}`}>{result.text}</span>
          {check.detail ? <span className="rv-checks__detail">{check.detail}</span> : null}
        </li>
      );
    })}
  </ul>
);

export default CheckList;
