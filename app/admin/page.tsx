'use client';
import { FormEvent, useEffect, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Content = { title: string; subtitle: string };
const initial: Content = { title: '', subtitle: '' };

export default function AdminPage() {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [content, setContent] = useState<Content>(initial);
  const [published, setPublished] = useState<Content>(initial);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    let subscription: { unsubscribe: () => void } | undefined;
    (async () => {
      try {
        const response = await fetch('/api/public-config', { cache: 'no-store' });
        if (!response.ok) throw new Error('Не удалось получить публичную конфигурацию Supabase');
        const config = await response.json();
        const client = createClient(config.url, config.key);
        const { data: { session } } = await client.auth.getSession();
        if (!mounted) return;
        setSupabase(client);
        setLoggedIn(Boolean(session));
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          if (mounted) setLoggedIn(Boolean(session));
        });
        subscription = data.subscription;
      } catch (error) {
        if (mounted) setStatus(String(error));
      } finally {
        if (mounted) setInitializing(false);
      }
    })();
    return () => { mounted = false; subscription?.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !loggedIn) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase.from('site_sections')
        .select('draft_content,published_content')
        .eq('section_key', 'psycoach_hero')
        .single();
      if (!active) return;
      if (error) setStatus('Нет доступа к разделу psycoach_hero: ' + error.message);
      else {
        const parsed = data.draft_content as Content;
        setContent({ title: parsed?.title ?? '', subtitle: parsed?.subtitle ?? '' });
        const live = data.published_content as Content;
        setPublished({ title: live?.title ?? '', subtitle: live?.subtitle ?? '' });
        setStatus('');
      }
    })();
    return () => { active = false; };
  }, [supabase, loggedIn]);

  async function login(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setStatus('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false); setPassword('');
    if (error) setStatus('Ошибка входа: ' + error.message);
    else setStatus('Вход выполнен');
  }

  async function save() {
    if (!supabase) return;
    setBusy(true); setStatus('');
    const { data, error } = await supabase.from('site_sections')
      .update({ draft_content: content })
      .eq('section_key', 'psycoach_hero')
      .select('section_key');
    setBusy(false);
    if (error) setStatus('Ошибка сохранения: ' + error.message);
    else if (!data?.length) setStatus('Сохранение не подтверждено: нет прав или раздел не найден');
    else setStatus('Черновик сохранен в PostgreSQL');
  }

  async function publish() {
    if (!supabase) return;
    if (!window.confirm('Опубликовать сохраненный черновик? Несохраненные изменения формы не публикуются.')) return;
    setBusy(true); setStatus('');
    const { data, error } = await supabase.rpc('publish_psycoach_hero_draft');
    setBusy(false);
    if (error) setStatus('Ошибка публикации: ' + error.message);
    else if (!data) setStatus('Публикация не подтверждена');
    else {
      const current = data as Content;
      setPublished({title: current.title ?? '', subtitle: current.subtitle ?? ''});
      setStatus('Черновик опубликован. Проверьте главную страницу /');
    }
  }

  async function logout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setContent(initial); setPassword(''); setStatus('Вы вышли');
  }

  const fieldStyle = { display: 'block', width: '100%', padding: 10, marginTop: 6, marginBottom: 16, boxSizing: 'border-box' as const };
  const buttonStyle = { padding: '12px 20px', cursor: 'pointer' };

  return <main>
    <h1>CMS Landing-PsyCoach</h1>
    <p>Управление первым экраном сайта. Изменения проходят через черновик и публикацию.</p><p><a href="/admin/catalog">Направления работы и цены</a> · <a href="/admin/details">Обо мне, метод, FAQ и контакты</a> · <a href="/admin/discounts">Скидки и промокоды</a> · <a href="/admin/reviews">Отзывы</a></p>
    {initializing && <p>Подключаем Supabase...</p>}
    {!initializing && !supabase && <p role="alert">{status}</p>}
    {supabase && !loggedIn && <form onSubmit={login}>
      <label>Email <input style={fieldStyle} type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label>Пароль <input style={fieldStyle} type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
      <button style={buttonStyle} type="submit" disabled={busy}>{busy ? 'Вход...' : 'Войти'}</button>
    </form>}
    {supabase && loggedIn && <section>
      <h2>Редактор первого экрана</h2>
      <label>Заголовок <input style={fieldStyle} value={content.title} onChange={event => setContent({...content, title: event.target.value})} /></label>
      <label>Подзаголовок <textarea style={{...fieldStyle,minHeight:100}} value={content.subtitle} onChange={event => setContent({...content, subtitle: event.target.value})} /></label>
      <button style={buttonStyle} disabled={busy} onClick={save}>Сохранить черновик</button>{' '}
      <button style={buttonStyle} disabled={busy} onClick={publish}>Опубликовать сохраненный черновик</button>{' '}
      <button style={buttonStyle} onClick={logout}>Выйти</button>
      <p>Перед публикацией сохраните изменения. Публикуется содержимое PostgreSQL, а не несохраненные поля формы.</p>
      <h3>Опубликовано сейчас</h3>
      <p><strong>{published.title}</strong></p><p>{published.subtitle}</p>
      <p><a href="/" target="_blank" rel="noreferrer">Посмотреть сайт</a></p>
    </section>}
    {status && <p role="status" style={{padding:12,background:'#f1f5f9',borderRadius:8}}>{status}</p>}
    <p><a href="/">На главную сайта</a></p>
  </main>;
}
