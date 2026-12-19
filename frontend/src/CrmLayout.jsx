import { useEffect, useState } from 'react';
import { translations } from './translations.js';
import './crm-layout.css';

const navigationItems = [
  { id: 'dashboard', path: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z' },
  {
    id: 'customers',
    path: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'
  },
  {
    id: 'events',
    path: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2'
  },
  {
    id: 'waitlists',
    path: 'M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01'
  },
  {
    id: 'about',
    path: 'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0'
  }
];

// Renders the responsive CRM navigation, header, and controlled language selector.
export default function CrmLayout({
  language,
  onLanguageChange,
  activeView,
  onViewChange,
  children
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const text = translations[language];

  // Selects a CRM view and closes the mobile navigation.
  function handleViewChange(view) {
    onViewChange(view);
    setMenuOpen(false);
  }

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    // Closes the mobile navigation when Escape is pressed.
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="crm-layout">
      <aside
        id="crm-navigation"
        className={`crm-sidebar${menuOpen ? ' is-open' : ''}`}
      >
        <a
          className="crm-brand"
          href="#crm-view"
          onClick={() => handleViewChange('dashboard')}
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M3 12v8M8 7v18M24 7v18M29 12v8M8 16h16" />
          </svg>
          <span>
            <strong>Gym AI</strong>
            <small>Assistant</small>
          </span>
        </a>

        <nav aria-label={text.workspace}>
          {navigationItems.map((item) => (
            <button
              key={item.id}
              className={`crm-nav-item${item.id === activeView ? ' is-active' : ''}`}
              type="button"
              aria-current={item.id === activeView ? 'page' : undefined}
              onClick={() => handleViewChange(item.id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={item.path} />
              </svg>
              {text.navigation[item.id]}
            </button>
          ))}
        </nav>

        <p className="crm-sidebar-footer">{text.readOnly}</p>
      </aside>

      <header className="crm-topbar">
        <button
          className="crm-menu-toggle"
          type="button"
          aria-label={menuOpen ? text.closeMenu : text.openMenu}
          aria-controls="crm-navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <p className="crm-breadcrumb">
          <span>{text.workspace}</span>
          <span aria-hidden="true">/</span>
          <strong>{text.navigation[activeView]}</strong>
        </p>

        <div className="crm-header-actions">
          <span className="crm-demo-badge">Demo</span>
          <div
            className="crm-language-switch"
            role="group"
            aria-label={text.language}
          >
            {['en', 'es'].map((option) => (
              <button
                key={option}
                type="button"
                lang={option}
                aria-label={option === 'en' ? 'English' : 'Español'}
                aria-pressed={language === option}
                onClick={() => onLanguageChange(option)}
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="crm-content" id="crm-view">
        {children}
      </div>
    </div>
  );
}
