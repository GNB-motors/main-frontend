/** The saved message with its Undo, for the place that was answered by mistake. */
export default function SavedToast({ text, onUndo }) {
  return (
    <span className="pi-saved-toast">
      {text}
      <button type="button" className="pi-saved-undo" onClick={onUndo}>
        Undo
      </button>
    </span>
  );
}
