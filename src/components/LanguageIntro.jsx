import { useEffect, useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { APP_LANGUAGES, createTranslator } from "../i18n.js";
import { RippleField } from "./RippleField.jsx";

function preferredLanguage() {
  for (const locale of navigator.languages || [navigator.language]) {
    const match = APP_LANGUAGES.find(({ id }) => id === locale.split("-")[0]);
    if (match) return match;
  }
  return APP_LANGUAGES.find(({ id }) => id === "en");
}

export function LanguageIntro({ closing, onChoose }) {
  const ref = useRef(null);
  const suggested = preferredLanguage();
  const t = createTranslator(suggested.id);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`language-intro ${closing ? "is-closing" : ""}`}
      lang={suggested.id}
      aria-labelledby="language-welcome"
      onCancel={(event) => event.preventDefault()}
    >
      <div className="language-intro-card">
        <div className="language-intro-brand-row">
          <img src="/icons/timeline-studio-icon.svg" width="36" height="36" alt="" />
          <strong>Timeline Studio</strong>
          <RippleField />
        </div>
        <div className="language-grid">
          <header>
            <h1 id="language-welcome">{t("languageTitle")}</h1>
            <p>{t("languageSaved")}</p>
          </header>
          <button
            className="language-preferred"
            type="button"
            disabled={closing}
            onClick={() => onChoose(suggested.id)}
          >
            {suggested.nativeName}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          {APP_LANGUAGES.filter(({ id }) => id !== suggested.id).map((language) => (
            <button
              type="button"
              key={language.id}
              lang={language.id}
              disabled={closing}
              onClick={() => onChoose(language.id)}
            >
              {language.nativeName}
              <span aria-hidden="true">{language.id.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
