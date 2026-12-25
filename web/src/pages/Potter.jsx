import { Logo } from '../components/layout/Brand.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { storeApi } from '../services/storeApi.js';
import { compressPhoto, readPhoto } from '../utils/photo.js';

const button = 'flex items-center justify-center gap-3 w-full rounded-2xl px-4 py-4 text-lg font-semibold cursor-pointer disabled:opacity-60';
const primary = button + ' bg-[#285744] text-white hover:bg-[#204434]';
const secondary = button + ' bg-white border border-sand hover:bg-terracotta-50';
const field = 'mt-1 block w-full rounded-xl border border-sand bg-white p-3';
const photoUrl = (item) => 'data:image/jpeg;base64,' + item.photo;

function Login() {
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await login(fields.get('email'), fields.get('password'));
    } catch {
      setMessage('প্রবেশ করা যায়নি। ইমেইল, পাসওয়ার্ড ও ইন্টারনেট সংযোগ দেখুন।');
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="space-y-5">
    <h1 className="text-2xl font-semibold">কারিগরের অ্যাকাউন্টে প্রবেশ করুন</h1>
    <label className="block">ইমেইল<input className={field} name="email" autoComplete="username" type="email" required /></label>
    <label className="block">পাসওয়ার্ড<input className={field} name="password" autoComplete="current-password" type="password" required /></label>
    {message && <p role="alert">{message}</p>}
    <button className={primary} disabled={busy}>{busy ? 'অপেক্ষা করুন…' : 'প্রবেশ করুন'}</button>
  </form>;
}

function Camera({ onPhoto, onClose, onError }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let closed = false;
    let stream;
    function stop() {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (closed) return stop();
        video.current.srcObject = stream;
        await video.current.play();
      } catch {
        if (!closed) onError('ক্যামেরা খোলা যায়নি। অনুমতি দিন অথবা নিচে ফোনের ক্যামেরা বা গ্যালারি বেছে নিন।');
      }
    }
    start();
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, []);

  function capture() {
    try { onPhoto(compressPhoto(video.current)); }
    catch { onError('ছবি তোলা যায়নি। আবার চেষ্টা করুন।'); }
  }
  return <>
    <video className="w-full max-h-[54vh] rounded-3xl bg-black" ref={video} muted playsInline onPlaying={() => setReady(true)} />
    <button className={primary} onClick={capture} disabled={!ready}>ছবি তুলুন</button>
    <button className={secondary} onClick={onClose}>ফিরে যান</button>
  </>;
}

function Studio() {
  const [data, setData] = useState(null);
  const [retry, setRetry] = useState(0);
  const [camera, setCamera] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const gallery = useRef(null);
  const nativeCamera = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    storeApi.potterPhotos(controller.signal).then(setData).catch((err) => {
      if (!controller.signal.aborted) setError(err.status === 403
        ? 'এই অ্যাকাউন্টটি কোনো সক্রিয় কারিগরের সঙ্গে যুক্ত নেই। অ্যাডমিনের সাহায্য নিন।'
        : 'তথ্য আনা যায়নি। ইন্টারনেট সংযোগ দেখুন।');
    });
    return () => controller.abort();
  }, [retry]);

  function preview(item) {
    setError('');
    setSent(false);
    setCamera(false);
    setDraft(item);
  }
  async function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try { preview(await readPhoto(file)); }
    catch { setError('ছবি খোলা যায়নি। ২০ এমবির মধ্যে JPG বা PNG ছবি দিন।'); }
    finally { setBusy(false); }
  }
  async function send() {
    setError('');
    setBusy(true);
    try {
      const saved = await storeApi.sendPhoto(draft);
      setData({ ...data, items: [{ ...draft, ...saved }, ...data.items].slice(0, 4) });
      setDraft(null);
      setSent(true);
    } catch (err) {
      setError(err.status === 403 ? 'অনুমতি নেই। অ্যাডমিনের সাহায্য নিন।' : 'ছবি পাঠানো নিশ্চিত করা যায়নি। আবার পাঠান।');
    } finally { setBusy(false); }
  }

  if (!data) return error ? <><p role="alert">{error}</p><button className={secondary} onClick={() => {
    setError(''); setRetry(retry + 1);
  }}>আবার চেষ্টা করুন</button></> : <p>অপেক্ষা করুন…</p>;

  return <>
    <h1 className="wrap-anywhere text-xl font-semibold sm:text-2xl">{draft ? 'ছবিটি ঠিক আছে?' : camera ? 'পণ্যটি ফ্রেমে রাখুন' : 'স্বাগতম, ' + data.name}</h1>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
    {!camera && !draft && !sent && <p className="text-clay-soft">ভালো আলোতে পুরো পণ্যটি ফ্রেমে রাখুন। ছবিতে যেন কারও মুখ না থাকে।</p>}
    {sent && <p role="status" className="rounded-xl bg-green-100 p-4 text-green-900">✓ ছবি সেভ হয়েছে। এখন পর্যালোচনার অপেক্ষায়।</p>}
    {camera ? <Camera onPhoto={preview} onClose={() => setCamera(false)} onError={(message) => {
      setCamera(false); setError(message);
    }} /> : draft ? <>
      <img src={photoUrl(draft)} alt="পাঠানোর আগে ছবিটি দেখুন" className="max-h-[48vh] w-full rounded-3xl object-contain bg-beige" />
      <button className={primary} onClick={send} disabled={busy}>{busy ? 'পাঠানো হচ্ছে…' : '✓ ছবি পাঠান'}</button>
      <button className={secondary} onClick={() => preview(null)} disabled={busy}>অন্য ছবি নিন</button>
    </> : <>
      <input hidden ref={gallery} type="file" accept="image/*" onChange={choose} />
      <input hidden ref={nativeCamera} type="file" accept="image/*" capture="environment" onChange={choose} />
      <button disabled={busy} className={primary + ' flex-col min-h-48'} onClick={() => {
        setSent(false); setError('');
        if (navigator.mediaDevices?.getUserMedia) setCamera(true);
        else nativeCamera.current.click();
      }}>
        <svg aria-hidden="true" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="4" />
        </svg>
        <span className="text-2xl">ছবি তুলুন</span>
      </button>
      {error && <button disabled={busy} className={secondary} onClick={() => nativeCamera.current.click()}>ফোনের ক্যামেরা খুলুন</button>}
      <button disabled={busy} className={secondary} onClick={() => gallery.current.click()}>{busy ? 'ছবি তৈরি হচ্ছে…' : 'গ্যালারি থেকে ছবি নিন'}</button>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-5">
        <h2 className="text-lg font-semibold">আমার সাম্প্রতিক ছবি</h2>
        <button type="button" disabled={busy} className="rounded-xl border border-line px-3 py-2 text-sm" onClick={() => { setError(''); setSent(false); setData(null); setRetry(n => n + 1); }}>আবার দেখুন</button>
      </div>
      {!data.items.length && <p>এখনও কোনো ছবি পাঠাননি।</p>}
      <div className="grid grid-cols-2 gap-3">{data.items.map((item) => <figure key={item.id}>
        <img className="aspect-square w-full rounded-2xl object-cover" src={photoUrl(item)} alt="পাঠানো পণ্যের ছবি" />
        <figcaption className={"mt-2 rounded-lg px-2 py-1 text-center text-sm " + (item.status === "approved" ? "bg-green-100 text-green-900" : item.status === "rejected" ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900")}>{{ pending: 'পর্যালোচনার অপেক্ষায়', approved: 'অনুমোদিত', rejected: 'অনুমোদন হয়নি' }[item.status] ?? 'পাঠানো হয়েছে'}</figcaption>
      </figure>)}</div>
    </>}
  </>;
}

export function PotterPage() {
  const { status, user, logout } = useAuth();
  return <main lang="bn" className="mx-auto min-h-screen max-w-lg space-y-4 px-4 py-3 sm:px-5 sm:py-7 text-clay-brown">
    <header className="mb-5 flex items-center justify-between border-b border-sand pb-3 sm:mb-9 sm:pb-5">
      <Link className="inline-flex items-center gap-2 text-xl font-bold text-terracotta-700" to="/"><Logo className="h-9 w-9" />মাটি · কারিগর</Link>
      {user && <button className="cursor-pointer rounded-full border border-sand bg-white px-3 text-sm" onClick={logout}>বের হন</button>}
    </header>
    {status === 'loading' ? 'অপেক্ষা করুন…' : user ? <Studio key={user.uid} /> : <Login />}
  </main>;
}
