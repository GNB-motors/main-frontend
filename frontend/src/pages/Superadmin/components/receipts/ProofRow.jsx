/** One value of the chat proof, with its name. */
const ProofRow = ({ label, value }) => (
  <div className="ra-proof-row">
    <span className="ra-proof-row__label">{label}</span>
    <span className="ra-proof-row__value">{value}</span>
  </div>
);

export default ProofRow;
