import { translations } from './translations.js';

// Explains the demo's purpose, architecture, and read-only scope.
export default function AboutView({ language, onExplore }) {
  const text = translations[language];
  const labels = text.aboutPage;

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="dashboard-introduction">
          <h1>{text.navigation.about}</h1>
          <p className="intro">{labels.description}</p>
        </div>
      </header>

      <aside className="demo-notice" aria-label={text.readOnly}>
        <span className="notice-symbol" aria-hidden="true">i</span>
        <span>{text.demoNotice}</span>
      </aside>

      {labels.sections.map((section) => (
        <section className="records-panel about-section" key={section.id}>
          <h2>{section.title}</h2>
          <p>{section.body}</p>
        </section>
      ))}

      <div className="about-actions">
        <button
          className="send-button"
          type="button"
          onClick={onExplore}
        >
          {labels.explore}
        </button>

        <a
          className="reset-button about-source-link"
          href="https://github.com/Ba77ousai/gym-ai-assistant"
          target="_blank"
          rel="noopener noreferrer"
        >
          {labels.source}
          <span aria-hidden="true"> ↗</span>
          <span className="record-secondary">{labels.newTab}</span>
        </a>
      </div>
    </main>
  );
}
