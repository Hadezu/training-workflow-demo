import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import TrainingAppCore from './TrainingAppCore';
import { trainingCopy, trainingPackagePath } from './training-copy';
import './reference.css';

const locale = location.pathname.startsWith('/en/') ? 'en' : 'pl';
const copy = trainingCopy[locale];
document.documentElement.lang = locale;
document.title = `${copy.title} · Training Flow`;

function TrainingReference() {
  const [about, setAbout] = useState(false);
  const english = locale === 'en';
  return <main className="training-page reference-page">
    <div className="reference-shell">
      <nav className="reference-nav" aria-label={locale === 'en' ? 'Language' : 'Język'}>
        <a href="/training" hrefLang="pl" aria-current={locale === 'pl' ? 'page' : undefined}>Polski</a>
        <a href="/en/training" hrefLang="en" aria-current={locale === 'en' ? 'page' : undefined}>English</a>
      </nav>
      {about ? (
        <section>
          <h1>{english ? 'About this demo' : 'O demonstracji'}</h1>
          <p>{english
            ? 'The sample shows a resumable SCORM 1.2 course and server-confirmed results for anonymous attempts.'
            : 'Przykład pokazuje wznawianie kursu SCORM 1.2 i potwierdzanie wyników anonimowych prób przez serwer.'}</p>
          <button type="button" className="training-button" onClick={() => setAbout(false)}>
            {english ? 'Back to training' : 'Wróć do szkolenia'}
          </button>
        </section>
      ) : (
        <>
          <TrainingAppCore locale={locale}/>
          <div className="training-support">
            <a href={trainingPackagePath} download>{copy.project.package}</a>
            <button type="button" className="training-button" onClick={() => setAbout(true)}>
              {english ? 'About this demo' : 'O demonstracji'}
            </button>
          </div>
        </>
      )}
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<TrainingReference/>);
