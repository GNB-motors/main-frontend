import { createPortal } from 'react-dom';

/** Keep a view's controls together in an optional shared toolbar. */
export default function ToolbarPortal({ target = null, className = '', children }) {
  return target ? createPortal(children, target) : <div className={className}>{children}</div>;
}
