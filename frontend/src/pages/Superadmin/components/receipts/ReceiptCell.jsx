import CellHint from '@/components/ui/CellHint';

/** One line of a cell. What does not fit, and where it came from, is in the tooltip. */
const ReceiptCell = ({ label, cell, className = '', children }) => {
  const text = (
    <span className={`rv-cell__text${cell.missing ? ' rv-cell__text--missing' : ''}`}>
      {cell.text}
    </span>
  );
  if (cell.details.length === 0) return <span className={`rv-cell ${className}`}>{text}</span>;
  return (
    <CellHint
      label={label}
      details={cell.details}
      ariaLabel={`${label}: ${cell.text}. ${cell.details.join(' ')}`}
      className={`rv-cell ${className}`}
      align="start"
    >
      {text}
      {children}
    </CellHint>
  );
};

export default ReceiptCell;
