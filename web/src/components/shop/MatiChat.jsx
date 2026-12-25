import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { storeApi } from '../../services/storeApi.js';
import { ProductImage } from './ProductImage.jsx';

const samples = ['৫০০ টাকার মধ্যে কী আছে?', 'How do I clean a clay pot?', 'মাটির কলসের দাম কত?', 'How do I order?'];

function ChatIcon() {
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M20 11.5a8 8 0 0 1-8.3 8A10 10 0 0 1 8 19l-5 2 1.5-5A8.5 8.5 0 1 1 20 11.5Z" />
    <path d="M7.5 10h9M7.5 14h6" strokeLinecap="round" />
  </svg>;
}

export function MatiChat() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const thread = useRef(null);
  const launcher = useRef(null);
  const pending = useRef(null);
  const field = useRef(null);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (open && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [turns, open, busy]);

  function clear() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setTurns([]);
    setInput('');
    field.current?.focus();
  }

  async function ask(value) {
    const question = value.trim();
    if (!question || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const last = turns.at(-1)?.products;
    const productId = last?.length === 1 ? last[0].id : pathname.match(/^\/shop\/([\w-]+)$/)?.[1];
    setInput('');
    setBusy(true);
    const previous = turns.slice(-11);
    setTurns([...previous, { question }]);
    try {
      const result = await storeApi.ask({ question, productId }, controller.signal);
      if (!controller.signal.aborted) setTurns([...previous, { question, ...result }]);
    } catch (err) {
      if (controller.signal.aborted) return;
      const bn = /[\u0980-\u09ff]/.test(question);
      const answer = err.status === 429
        ? (bn ? 'এক মিনিট পরে আবার প্রশ্ন করুন।' : 'Please try again in a minute.')
        : (bn ? 'সংযোগ পাওয়া যায়নি। আবার চেষ্টা করুন।' : 'Could not reach the shop. Please try again.');
      setTurns([...previous, { question, answer, failed: true }]);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-50 sm:bottom-6 sm:right-6">
      <button ref={launcher} type="button" hidden={open} aria-expanded={open} aria-controls="mati-chat"
        onClick={() => setOpen(true)}
        className="flex cursor-pointer items-center gap-2 rounded-full bg-[#285744] p-3 sm:px-5 font-semibold text-white shadow-lg hover:bg-[#204434]">
        <ChatIcon /> <span className="sr-only sm:not-sr-only">মাটি সহকারী</span>
      </button>
      {open && (
        <section id="mati-chat" aria-label="Mati assistant" onKeyDown={(event) => {
          if (event.key === 'Escape') { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()); }
        }} className="flex h-[min(620px,calc(100dvh-3rem))] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-sand bg-cream shadow-2xl">
          <header className="flex items-center gap-2 bg-[#285744] px-3 py-2 sm:gap-3 sm:px-5 sm:py-4 text-white">
            <ChatIcon />
            <div className="flex-1"><strong lang="bn">মাটি সহকারী</strong><p className="text-xs text-white/80">Mati · বাংলা / English</p></div>
            <button type="button" className="cursor-pointer p-2 text-xs underline" onClick={clear}>Clear</button>
            <button type="button" aria-label="Close chat" className="cursor-pointer px-2 text-2xl" onClick={() => setOpen(false)}>×</button>
          </header>
          <div ref={thread} role="log" aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 text-sm leading-relaxed">
            {!turns.length && <>
              <div className="rounded-2xl rounded-tl-sm border border-beige bg-white p-4">
                <p lang="bn" className="mb-1 text-base font-semibold">কী খুঁজছেন?</p>
                <p>Ask about prices, stock, pottery care or ordering.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {samples.map((q) => <button type="button" className="cursor-pointer rounded-2xl border border-sand bg-white px-3 py-2 text-left hover:border-terracotta-500" key={q} onClick={() => ask(q)}>{q}</button>)}
              </div>
              <p className="text-xs text-clay-soft">AI may summarize shop information. Keep personal details out of chat.</p>
              <p lang="bn" className="text-xs text-clay-soft">ফোন নম্বর বা ব্যক্তিগত তথ্য দেবেন না।</p>
            </>}
            {turns.map((turn, index) => <div key={index} className="space-y-2">
              <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-terracotta-600 px-4 py-2 wrap-anywhere text-white">{turn.question}</p>
              {turn.answer && <div lang={turn.language} className="space-y-3 rounded-2xl rounded-tl-sm border border-beige bg-white p-3">
                <p className="whitespace-pre-line wrap-anywhere">{turn.answer}</p>
                {turn.products?.map((p) => <Link key={p.id} to={'/shop/' + p.id} onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl border border-beige p-2 hover:border-terracotta-500">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg"><ProductImage src={p.thumbUrl} alt="" /></span>
                  <span className="min-w-0 flex-1"><strong className="block truncate">{p.name}</strong><span className="text-xs text-clay-soft">{p.district} · ৳{p.price}</span></span>
                  <span aria-hidden="true">→</span>
                </Link>)}
                {turn.source && <p className="text-xs text-clay-soft">{turn.generated ? 'Gemini · ' : ''}{turn.source}</p>}
                {turn.failed && <button type="button" className="underline" onClick={() => ask(turn.question)} disabled={busy}>Retry</button>}
              </div>}
            </div>)}
            {busy && <p role="status" className="animate-pulse text-clay-soft">খুঁজছি… / Looking up…</p>}
          </div>
          <form className="flex gap-2 border-t border-sand bg-white p-3" onSubmit={(event) => { event.preventDefault(); ask(input); }}>
            <input ref={field} autoFocus aria-label="Ask Mati" autoComplete="off" maxLength={400} value={input} onChange={(event) => setInput(event.target.value)}
              className="min-w-0 flex-1 rounded-full border border-sand px-4 text-base" placeholder="প্রশ্ন লিখুন / Ask Mati" />
            <button type="submit" aria-label="Send question" className="h-11 w-11 cursor-pointer rounded-full bg-[#285744] text-xl text-white disabled:opacity-40" disabled={busy || !input.trim()}>↑</button>
          </form>
        </section>
      )}
    </div>
  );
}
