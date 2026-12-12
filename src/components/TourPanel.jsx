import { useI18n } from "../i18n/I18nContext";

export default function TourPanel({
  currentOnboardingStep,
  isOnboardingFirstStep,
  isOnboardingLastStep,
  onboardingTutorialStepCount,
  onboardingTutorialStepIndex,
  setIsOnboardingVisible,
  setOnboardingTutorialStep,
}) {
  const { t } = useI18n();
  return (
    <div
      className="tour-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-heading"
    >
      <p className="onboarding-eyebrow">
        {t("onboarding.guidedTourStep", {
          current: onboardingTutorialStepIndex + 1,
          total: onboardingTutorialStepCount,
        })}
      </p>
      <h3 id="tour-heading" className="tour-panel-title">
        {currentOnboardingStep?.title || t("onboarding.quickStart")}
      </h3>
      <p className="tour-panel-detail">
        {currentOnboardingStep?.detail || ""}
      </p>
      {currentOnboardingStep?.tip ? (
        <p className="onboarding-tip">{currentOnboardingStep.tip}</p>
      ) : null}
      <div
        className="onboarding-progress-bar tour-progress-bar"
        aria-hidden="true"
      >
        <span
          style={{
            width: `${((onboardingTutorialStepIndex + 1) / onboardingTutorialStepCount) * 100}%`,
          }}
        />
      </div>
      <div className="onboarding-tutorial-actions">
        <button
          type="button"
          className="onboarding-tutorial-btn"
          onClick={() =>
            setOnboardingTutorialStep((current) => Math.max(0, current - 1))
          }
          disabled={isOnboardingFirstStep}
        >
          {t("onboarding.previous")}
        </button>
        <button
          type="button"
          className="onboarding-tutorial-btn"
          onClick={() => setIsOnboardingVisible(false)}
        >
          {t("onboarding.skip")}
        </button>
        <button
          type="button"
          className="onboarding-tutorial-btn is-primary"
          onClick={() => {
            if (isOnboardingLastStep) {
              setIsOnboardingVisible(false);
              return;
            }
            setOnboardingTutorialStep((current) =>
              Math.min(onboardingTutorialStepCount - 1, current + 1),
            );
          }}
        >
          {isOnboardingLastStep ? t("onboarding.finish") : t("onboarding.next")}
        </button>
      </div>
    </div>
  );
}
