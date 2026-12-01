/**
 * Ephemeral accessible status toast for feedback on actions like copying,
 * starring a wallet, saving a nickname, or exporting a snapshot card.
 */
export default function ToastBanner({ message }) {
  if (!message) {
    return null;
  }

  return (
    <div className="app-toast-banner" role="status" aria-live="polite">
      {message}
    </div>
  );
}
