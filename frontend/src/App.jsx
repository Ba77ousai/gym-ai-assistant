import { useEffect, useRef, useState } from 'react';
import { resetChatSession, sendChatMessage } from './chat-api.js';
import { getDemoContext } from './demo-context-api.js';

const suggestedQuestions = [
  '¿Qué clases tienen lugares disponibles mañana?',
  '¿Cuáles son las próximas reservas de James Parker?',
  '¿Cuántas personas están en espera para la clase de las 18:00?'
];

// Renders the chat interface and manages messages, drafts, pending state, and errors.
export default function App() {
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
          setContextError(failure.message);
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
        message: failure.message,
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
        message: failure.message,
        requestId: failure.requestId ?? null
      });
    } finally {
      inFlight.current = false;
      setIsPending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <main className="app-shell">
      <header className="page-header">
        <p className="eyebrow">Asistente del gimnasio</p>
        <h1>Gym AI Assistant</h1>
        <p className="intro">
          Consultá clases, reservas y listas de espera en lenguaje natural.
        </p>
      </header>

      <aside className="demo-notice" aria-label="Alcance de la demostración">
        <strong>Demostración con datos ficticios.</strong>
        <span> Solo consultas: no se crean ni modifican reservas.</span>
      </aside>

      <aside className="temporal-context" aria-label="Referencia temporal">
        {demoContext ? (
          <>
            <p>
              <strong>Fecha del servidor al actualizar esta vista:</strong>{' '}
              {demoContext.currentDate}
              {' · '}
              <strong>Zona horaria:</strong> {demoContext.timeZone}
            </p>
            <p>
              <strong>Fecha base de los datos:</strong> {demoContext.baseDate}.
              {' '}“Hoy” y “mañana” se interpretan con la fecha del servidor
              al enviar cada consulta.
            </p>
          </>
        ) : (
          <p role="status">
            {contextError ?? 'Cargando referencia temporal…'}
          </p>
        )}
      </aside>

      <section className="chat-panel" aria-labelledby="chat-title">
        <div className="chat-heading">
          <h2 id="chat-title">Conversación</h2>
          <button
            className="reset-button"
            type="button"
            onClick={handleReset}
            disabled={isBusy}
          >
            {isResetting ? 'Reiniciando…' : 'Nueva conversación'}
          </button>
        </div>

        <div role="log" aria-label="Mensajes de la conversación" aria-live="polite">
          {messages.length === 0 ? (
            <p className="empty-state">
              Escribí una consulta o elegí uno de los ejemplos.
            </p>
          ) : (
            <ol className="message-list">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className={`message message--${message.role}`}
                >
                  <strong className="message-role">
                    {message.role === 'user' ? 'Vos' : 'Asistente'}
                  </strong>
                  <p>{message.content}</p>
                  {message.role === 'assistant' && message.tools?.length > 0 && (
                    <details className="tool-details">
                      <summary>Herramientas utilizadas ({message.tools.length})</summary>
                      <ul className="tool-list">
                        {message.tools.map((tool) => (
                          <li key={tool.callId}>
                            <code>{tool.name}</code>
                            <strong>Argumentos</strong>
                            <pre>{JSON.stringify(tool.arguments, null, 2)}</pre>
                            <strong>Resultado resumido</strong>
                            <pre>{JSON.stringify(tool.result, null, 2)}</pre>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              ))}
              <li ref={messagesEndRef} aria-hidden="true" />
            </ol>
          )}
        </div>

        {isPending && (
          <p className="pending-state" role="status">
            Consultando al asistente…
          </p>
        )}

        {isResetting && (
          <p className="pending-state" role="status">
            Reiniciando la conversación…
          </p>
        )}

        {error && (
          <div className="error-notice" role="alert">
            <p>{error.message}</p>
            {error.requestId && (
              <p className="request-reference">
                Referencia: {error.requestId}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} aria-busy={isBusy}>
          <label htmlFor="chat-message">Tu consulta</label>
          <textarea
            ref={inputRef}
            id="chat-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={1000}
            rows={3}
            disabled={isBusy}
            placeholder="Por ejemplo: ¿qué clases hay mañana?"
            required
          />
          <div className="composer-actions">
            <span className="character-count">{draft.length}/1000</span>
            <button
              className="send-button"
              type="submit"
              disabled={isBusy || draft.trim().length === 0}
            >
              {isPending ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        </form>
      </section>

      <section className="examples" aria-labelledby="examples-title">
        <h2 id="examples-title">Ejemplos de consultas</h2>
        <ul className="question-list">
          {suggestedQuestions.map((question) => (
            <li key={question}>
              <button
                className="question-button"
                type="button"
                disabled={isBusy}
                onClick={() => handleSuggestion(question)}
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
