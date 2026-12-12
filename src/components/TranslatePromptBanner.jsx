import { useI18n } from "../i18n/I18nContext";

/**
 * Non-blocking floating card offering one-click translation when the user's
 * browser locale, CDN country header, or timezone points to a supported
 * non-English language.
 */
export default function TranslatePromptBanner() {
  const {
    suggestedLocale,
    acceptSuggestedLocale,
    dismissSuggestedLocale,
  } = useI18n();

  if (!suggestedLocale?.copy) {
    return null;
  }

  const { copy } = suggestedLocale;

  return (
    <aside
      className="translate-prompt-banner"
      role="region"
      aria-label={copy.title}
      lang={suggestedLocale.locale}
    >
      <div className="translate-prompt-head">
        <div className="translate-prompt-title-group">
          <span className="translate-prompt-kicker">{copy.kicker}</span>
          <strong className="translate-prompt-title">{copy.title}</strong>
        </div>
        <button
          type="button"
          className="translate-prompt-close"
          onClick={dismissSuggestedLocale}
          aria-label={copy.dismissAria}
          title={copy.dismissAria}
        >
          ×
        </button>
      </div>
      <p className="translate-prompt-body">{copy.body}</p>
      <div className="translate-prompt-actions">
        <button
          type="button"
          className="translate-prompt-btn is-primary"
          onClick={acceptSuggestedLocale}
        >
          {copy.switchCta}
        </button>
        <button
          type="button"
          className="translate-prompt-btn is-secondary"
          onClick={dismissSuggestedLocale}
        >
          {copy.keepEnglish}
        </button>
      </div>
    </aside>
  );
}
