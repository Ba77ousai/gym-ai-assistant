import { useEffect, useRef, useState } from 'react';
import { resetChatSession, sendChatMessage } from './chat-api.js';
import { getDemoContext } from './demo-context-api.js';
import CrmLayout from './CrmLayout.jsx';
import { defaultLanguage, translations } from './translations.js';
import { getErrorMessage } from './client-errors.js';
import AssistantResponse from './AssistantResponse.js';
import ToolPanel from './ToolPanel.js';
import EventsView from './EventsView.jsx';
import CustomersView from './CustomersView.jsx';
import WaitlistsView from './WaitlistsView.jsx';
import AboutView from './AboutView.jsx';
import { formatCalendarDate } from './formatters.js';

// Renders the chat interface and manages messages, drafts, pending state, and errors.
export default function App() {
  const [language, setLanguage] = useState(defaultLanguage);
  const [activeView, setActiveView] = useState('about');
  const text = translations[language];
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState([]);
  const [isPending, setIsPending] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const isBusy = isPending || isResetting;
  const [error, setError] = useState(null);
  const [demoContext, setDemoContext] = useState(null);
  const [contextError, setContextError] = useState(null);
  const inFlight = useRef(false);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    // Refreshes the server reference when the page opens or regains focus.
    async function loadDemoContext() {
      try {
        const context = await getDemoContext({
          signal: controller.signal
        });

        if (!controller.signal.aborted) {
          setDemoContext(context);
          setContextError(null);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setDemoContext(null);
          setContextError(failure.code ?? 'context_load_failed');
        }
      }
    }

    void loadDemoContext();
    window.addEventListener('focus', loadDemoContext);

    return () => {
      controller.abort();
      window.removeEventListener('focus', loadDemoContext);
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [messages, isPending]);

  // Fills the draft from a suggestion without sending a request.
  function handleSuggestion(question) {
    if (inFlight.current) {
      return;
    }

    setDraft(question);
    setError(null);
    inputRef.current?.focus();
  }

  // Resets the backend session and clears the interface only after success.
  async function handleReset() {
    if (inFlight.current) {
      return;
    }

    inFlight.current = true;
    setIsResetting(true);
    setError(null);

    try {
      await resetChatSession();
      setMessages([]);
      setDraft('');
    } catch (failure) {
      setError({
        code: failure.code ?? 'request_failed',
        requestId: failure.requestId ?? null
      });
    } finally {
      inFlight.current = false;
      setIsResetting(false);
    }
  }

  // Sends one message and restores the draft if the request fails.
  async function handleSubmit(event) {
    event.preventDefault();

    if (inFlight.current) {
      return;
    }

    const content = draft.trim();

    if (!content) {
      return;
    }

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content
    };

    inFlight.current = true;
    setIsPending(true);
    setError(null);
    setDraft('');
    setMessages((current) => [...current, userMessage]);

    try {
      const result = await sendChatMessage(content);

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.reply,
          tools: result.tools
        }
      ]);
    } catch (failure) {
      setMessages((current) =>
        current.filter((message) => message.id !== userMessage.id)
      );
      setDraft(content);
      setError({
        code: failure.code ?? 'request_failed',
        requestId: failure.requestId ?? null
      });
    } finally {
      inFlight.current = false;
      setIsPending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <CrmLayout
      language={language}
      onLanguageChange={setLanguage}
      activeView={activeView}
      onViewChange={setActiveView}
    >
    <main className="app-shell" hidden={activeView !== 'dashboard'}>
      <header className="page-header">
        <div className="dashboard-introduction">
          <h1>{text.dashboardTitle}</h1>
          <p className="intro">{text.dashboardDescription}</p>
        </div>

        <aside
          className="temporal-context"
          aria-label={text.temporalContext}
        >
          {demoContext ? (
            <>
              <p>
                <strong>{text.serverDate}:</strong>{' '}
                {formatCalendarDate(demoContext.currentDate, text.locale)}
                {' · '}
                {demoContext.timeZone}
              </p>
              <p>
                {text.baseDate}:{' '}
                {formatCalendarDate(demoContext.baseDate, text.locale)}
              </p>
              <p className="temporal-help">{text.relativeDates}</p>
            </>
          ) : (
            <p role="status">
              {contextError
                ? getErrorMessage(contextError, language)
                : text.loadingContext}
            </p>
          )}
        </aside>
      </header>

      <aside className="demo-notice" aria-label={text.readOnly}>
        <span className="notice-symbol" aria-hidden="true">i</span>
        <span>{text.demoNotice}</span>
      </aside>

      <section className="chat-panel" aria-labelledby="chat-title">
        <div className="chat-heading">
          <h2 id="chat-title">{text.conversation}</h2>
          <button
            className="reset-button"
            type="button"
            onClick={handleReset}
            disabled={isBusy}
          >
            {isResetting ? text.resetting : text.newConversation}
          </button>
        </div>

        <div role="log" aria-label={text.messages} aria-live="polite">
          {messages.length === 0 ? (
            <p className="empty-state">
              {text.emptyConversation}
            </p>
          ) : (
            <ol className="message-list">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className={`message message--${message.role}`}
                >
                  <strong className="message-role">
                    {message.role === 'user' ? text.user : text.assistant}
                  </strong>
                  {message.role === 'assistant' ? (
                    <AssistantResponse content={message.content} />
                  ) : (
                    <p>{message.content}</p>
                  )}
                  {message.role === 'assistant' && message.tools?.length > 0 && (
                    <ToolPanel tools={message.tools} language={language} />
                  )}
                </li>
              ))}
              <li ref={messagesEndRef} aria-hidden="true" />
            </ol>
          )}
        </div>

        {isPending && (
          <p className="pending-state" role="status">
            {text.pending}
          </p>
        )}

        {isResetting && (
          <p className="pending-state" role="status">
            {text.resetting}
          </p>
        )}

        {error && (
          <div className="error-notice" role="alert">
            <p>{getErrorMessage(error.code, language)}</p>
            {error.requestId && (
              <p className="request-reference">
                {text.requestReference}: {error.requestId}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} aria-busy={isBusy}>
          <label htmlFor="chat-message">{text.messageLabel}</label>
          <textarea
            ref={inputRef}
            id="chat-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={1000}
            rows={3}
            disabled={isBusy}
            placeholder={text.messagePlaceholder}
            required
          />
          <div className="composer-actions">
            <span className="character-count">{draft.length}/1000</span>
            <button
              className="send-button"
              type="submit"
              disabled={isBusy || draft.trim().length === 0}
            >
              {isPending ? text.sending : text.send}
            </button>
          </div>
        </form>
      </section>

      <section className="examples" aria-labelledby="examples-title">
        <h2 id="examples-title">{text.examples}</h2>
        <ul className="question-list">
          {text.suggestions.map((suggestion) => (
            <li key={suggestion.message}>
              <button
                className="question-button"
                type="button"
                disabled={isBusy}
                onClick={() => handleSuggestion(suggestion.message)}
              >
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
    {activeView === 'events' && <EventsView language={language} />}
    {activeView === 'customers' && <CustomersView language={language} />}
    {activeView === 'waitlists' && <WaitlistsView language={language} />}
    {activeView === 'about' && (
      <AboutView
        language={language}
        onExplore={() => setActiveView('dashboard')}
      />
    )}
    </CrmLayout>
  );
}
