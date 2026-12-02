import { useState } from 'react';

export function CoachComposer({ enabled, onAsk, contextLabel }: { enabled: boolean; onAsk: (question: string) => void;contextLabel?:string }) {
  const [question, setQuestion] = useState('');
  return <form className="coach-composer" aria-label="Coach question" onSubmit={event => {
    event.preventDefault();
    if (!enabled || !question.trim()) return;
    onAsk(question.trim()); setQuestion('');
  }}>
    {contextLabel&&<p className="coach-question-context" aria-live="polite">{contextLabel}</p>}
    <div className="coach-input-row">
      <input disabled={!enabled} value={question} onChange={event => setQuestion(event.target.value)} maxLength={1000} type="text" aria-label="Ask the coach" placeholder="Ask about a move…" />
      <button disabled={!enabled || !question.trim()} type="submit" aria-label="Send to coach">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M10 15V5m-4 4 4-4 4 4" /></svg>
      </button>
    </div>
  </form>;
}
