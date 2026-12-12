import { useI18n } from "../i18n/I18nContext";

export default function WelcomeDialog({
  handleReplayTutorial,
  setIsOnboardingVisible,
  setUserSkillLevel,
}) {
  const { t } = useI18n();
  return (
    <div
      className="onboarding-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-heading"
    >
      <div className="onboarding-card onboarding-card-minimal">
        <p className="onboarding-eyebrow" translate="no">
          {t("onboarding.brand")}
        </p>
        <h3 id="welcome-heading" className="onboarding-title">
          {t("onboarding.welcomeTitle")}
        </h3>
        <p className="onboarding-intro">{t("onboarding.welcomeIntro")}</p>
        <div className="skill-selection">
          <p className="skill-prompt">{t("onboarding.skillPrompt")}</p>
          <button
            type="button"
            className="skill-button beginner-btn"
            onClick={() => {
              handleReplayTutorial();
            }}
          >
            <span className="skill-button-icon" aria-hidden="true">
              ◎
            </span>
            <span className="skill-button-label">{t("onboarding.newHere")}</span>
            <span className="skill-description">
              {t("onboarding.newHereDesc")}
            </span>
          </button>
          <button
            type="button"
            className="skill-button poweruser-btn"
            onClick={() => {
              setUserSkillLevel("power-user");
              setIsOnboardingVisible(false);
            }}
          >
            <span className="skill-button-icon" aria-hidden="true">
              ↗
            </span>
            <span className="skill-button-label">
              {t("onboarding.knowWay")}
            </span>
            <span className="skill-description">
              {t("onboarding.knowWayDesc")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
