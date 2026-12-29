(() => {
  'use strict';
  const pl = {
    title: 'Bezpieczny import CSV',
    lessons: [
      ['Chroń dane źródłowe', 'Zachowaj kopię oryginalnego eksportu. Otwórz roboczą kopię i przed importem wskaż kolumny tekstowe. Identyfikator 00417 musi pozostać 00417, nawet jeśli arkusz proponuje zamianę na liczbę.',
        'Przykład: identyfikatory 00417 i 417 mogą oznaczać różnych dostawców. Po konwersji na liczby trudno odzyskać prawidłowe przypisania.'],
      ['Sprawdź dane przed importem', 'Uzgodnij kolumnę, która identyfikuje rekord. Powtórzone klucze oznacz w raporcie i rozstrzygnij z właścicielem danych. Nie wybieraj po cichu jednego z wierszy.',
        'Wiersze z brakującymi wymaganymi polami odłóż do osobnej listy. Zapisz przyczynę przy każdym wierszu, aby poprawić go i ponowić wczytanie. Do prób używaj danych syntetycznych albo zanonimizowanych.'],
      ['Zweryfikuj import i rozwiąż quiz', 'Po imporcie porównaj liczby rekordów i uzgodnione sumy kontrolne z eksportem. Wyjaśnij różnice, uwzględniając odłożone wiersze. Potwierdź wynik przed oddaniem danych do pracy.',
        'Wybierz po jednej odpowiedzi. Do zaliczenia potrzebujesz czterech poprawnych z pięciu.'],
    ],
    questions: [
      ['Jak zachować klucz 00417?', ['Zamienić go na 417', 'Wczytać kolumnę jako tekst', 'Usunąć go z pliku']],
      ['Co zrobić przy powtórzonym kluczu?', ['Zawsze zachować pierwszy wiersz', 'Zaimportować oba bez sprawdzenia', 'Oznaczyć konflikt i wyjaśnić go']],
      ['Co zrobić z wierszem bez wymaganego pola?', ['Odłożyć go z podaną przyczyną', 'Wpisać losową wartość', 'Pominąć go bez śladu']],
      ['Jak zweryfikować wynik importu?', ['Sprawdzić tylko nagłówki', 'Porównać liczby rekordów i uzgodnione sumy', 'Polegać na komunikacie o zakończeniu']],
      ['Jakich danych użyć do próby?', ['Pełnego eksportu danych klientów', 'Danych z prywatnej skrzynki', 'Danych syntetycznych lub zanonimizowanych']],
    ],
    step: (index) => 'Lekcja ' + index + ' z 3',
    next: 'Dalej: ', back: 'Wstecz', suspend: 'Zapisz i wyjdź', submit: 'Wyślij quiz',
    missing: 'Brakuje połączenia z SCORM 1.2. Uruchom kurs z panelu szkolenia lub zaimportuj pakiet do systemu LMS.',
    invalid: 'Nie udało się przekazać danych do odtwarzacza. Otwórz kurs ponownie z panelu.',
    disconnected: 'Panel został zamknięty lub przeładowany. Otwórz kurs ponownie z panelu szkolenia.',
    pending: 'Zapisywanie na serwerze…', saved: 'Zapisano na serwerze', ready: 'Połączono z odtwarzaczem',
    retry: 'Zapis niepotwierdzony. Spróbuj ponownie.', retryButton: 'Ponów zapis',
    conflict: 'Ta próba zmieniła się w innym oknie. Wróć do panelu i wczytaj zapisany stan.',
    unavailable: 'Próba jest niedostępna. Wróć do panelu szkolenia.',
    passed: 'Zaliczono', failed: 'Nie zaliczono', return: 'Wróć do panelu',
    externalSaved: 'Przekazano postęp do systemu LMS.', externalDone: 'Przekazano wynik do systemu LMS.',
  };
  const en = {
    title: 'Safe CSV imports',
    lessons: [
      ['Protect the source', 'Keep the original export. Work on a copy and tell the importer which columns contain text. An identifier like 00417 must remain 00417 even if a spreadsheet offers to convert it to a number.',
        'Example: 00417 and 417 can identify different suppliers. A conversion to numbers can make their records hard to separate later.'],
      ['Review the import', 'Agree which column uniquely identifies a record. Flag duplicate keys in a report and resolve them with the data owner. Avoid silently choosing one row.',
        'Set aside rows missing required fields and record the reason beside each row. This lets you correct and retry them. Use synthetic or sanitized samples in trial runs.'],
      ['Verify and take the quiz', 'After importing, compare the record counts and agreed control totals with the export. Account for the rows you set aside and resolve differences before handing over the data.',
        'Choose one answer per question. Four correct answers out of five are required to pass.'],
    ],
    questions: [
      ['How do you preserve the key 00417?', ['Convert it to 417', 'Import the column as text', 'Remove it from the file']],
      ['What should you do with a duplicate key?', ['Always keep the first row', 'Import both rows without checking', 'Flag the conflict and resolve it']],
      ['What should you do with a row missing a required field?', ['Set it aside and record why', 'Insert a random value', 'Drop it without a record']],
      ['How do you verify the import?', ['Check only the headers', 'Compare record counts and agreed totals', 'Rely on the completion message']],
      ['Which data should you use for trial runs?', ['A full export of customer data', 'Data from a private inbox', 'Synthetic or sanitized data']],
    ],
    step: (index) => 'Lesson ' + index + ' of 3',
    next: 'Next: ', back: 'Back', suspend: 'Save and exit', submit: 'Submit quiz',
    missing: 'The SCORM 1.2 connection is missing. Launch the course from the training dashboard or import its package into an LMS.',
    invalid: 'The player could not accept the changes. Open the course again from the dashboard.',
    disconnected: 'The dashboard was closed or reloaded. Open the course again from the training dashboard.',
    pending: 'Saving to the server…', saved: 'Saved on the server', ready: 'Connected to the player',
    retry: 'Save unconfirmed. Try the same save again.', retryButton: 'Retry save',
    conflict: 'This attempt changed in another window. Return to the dashboard and load the saved state.',
    unavailable: 'The attempt is unavailable. Return to the dashboard.',
    passed: 'Passed', failed: 'Failed', return: 'Return to dashboard',
    externalSaved: 'Progress sent to the LMS.', externalDone: 'Result sent to the LMS.',
  };

  const english = new URLSearchParams(location.search).get('lang') === 'en' ||
    (!new URLSearchParams(location.search).has('lang') && navigator.language.toLowerCase().startsWith('en'));
  const text = english ? en : pl;
  const byId = id => document.getElementById(id);
  const locations = ['intro', 'review', 'quiz'];
  const choices = ['a', 'b', 'c'];
  const key = ['b', 'c', 'a', 'b', 'c'];
  const form = byId('quiz');
  const status = byId('save-status');
  const retry = byId('retry');
  const goBack = byId('return');

  document.documentElement.lang = english ? 'en' : 'pl';
  document.title = byId('course-title').textContent = text.title;

  function findAPI(start) {
    let candidate = start;
    for (let depth = 0; candidate && depth < 8; depth += 1) {
      try {
        if (typeof candidate.API?.LMSInitialize === 'function') return candidate.API;
        if (candidate === candidate.parent) return null;
        candidate = candidate.parent;
      } catch {
        return null;
      }
    }
    return null;
  }

  const api = findAPI(window) || findAPI(window.opener);
  if (!api || api.LMSInitialize('') !== 'true') {
    byId('api-error').textContent = text.missing;
    byId('api-error').hidden = false;
    return;
  }

  const portal = api.trainingFlow;
  const position = locations.indexOf(api.LMSGetValue('cmi.core.lesson_location'));
  let lesson = Math.max(0, position);
  let ended = false;
  const visited = new Set([locations[lesson]]);
  const answers = {};
  try {
    const saved = JSON.parse(api.LMSGetValue('cmi.suspend_data'));
    for (const step of locations) if (saved.visited?.includes(step)) visited.add(step);
    text.questions.forEach((_, index) => {
      const question = 'q' + (index + 1);
      const choice = saved.answers?.[question];
      if (choices.includes(choice)) answers[question] = choice;
    });
  } catch {
    // An LMS can provide empty suspend data on first launch.
  }

  text.questions.forEach(([label, options], index) => {
    const question = 'q' + (index + 1);
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = (index + 1) + '. ' + label;
    field.append(legend);
    options.forEach((option, choiceIndex) => {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = question;
      radio.value = choices[choiceIndex];
      radio.checked = answers[question] === radio.value;
      radio.required = true;
      label.append(radio, option);
      field.append(label);
    });
    byId('questions').append(field);
  });

  function showLesson(focus) {
    const [title, ...paragraphs] = text.lessons[lesson];
    byId('lesson-count').textContent = text.step(lesson + 1);
    byId('lesson-title').textContent = title;
    byId('lesson-content').replaceChildren(...paragraphs.map(body => {
      const p = document.createElement('p');
      p.textContent = body;
      return p;
    }));
    byId('back').hidden = lesson === 0;
    byId('next').hidden = lesson === 2;
    byId('next').textContent = lesson < 2 ? text.next + text.lessons[lesson + 1][0] : '';
    form.hidden = lesson !== 2;
    if (focus) byId('lesson-title').focus();
  }

  function writeProgress(submitted) {
    return api.LMSSetValue('cmi.core.lesson_location', locations[lesson]) === 'true' &&
      api.LMSSetValue('cmi.suspend_data', JSON.stringify({visited: [...visited], answers, submitted})) === 'true';
  }

  function save() {
    if (!writeProgress(false) || api.LMSCommit('') !== 'true') {
      status.textContent = text.invalid;
    } else if (!portal) {
      status.textContent = text.externalSaved;
    }
  }

  function navigate(nextLesson) {
    lesson = nextLesson;
    visited.add(locations[lesson]);
    showLesson(true);
    save();
  }

  function finish(submitted) {
    if (ended) return;
    if (!writeProgress(submitted) || api.LMSSetValue('cmi.core.exit', submitted ? '' : 'suspend') !== 'true' ||
      (submitted && !reportScoreToLms()) || api.LMSFinish('') !== 'true') {
      status.textContent = text.invalid;
      return;
    }
    ended = true;
    byId('steps').hidden = form.hidden = true;
    goBack.hidden = !portal;
    if (!portal) status.textContent = submitted ? text.externalDone : text.externalSaved;
  }

  function reportScoreToLms() {
    const score = key.reduce((sum, choice, index) => sum + (answers['q' + (index + 1)] === choice ? 20 : 0), 0);
    return api.LMSSetValue('cmi.core.score.min', '0') === 'true' &&
      api.LMSSetValue('cmi.core.score.max', '100') === 'true' &&
      api.LMSSetValue('cmi.core.score.raw', String(score)) === 'true' &&
      api.LMSSetValue('cmi.core.lesson_status', score >= 80 ? 'passed' : 'failed') === 'true';
  }

  form.addEventListener('change', event => {
    answers[event.target.name] = event.target.value;
    save();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    finish(true);
  });
  byId('next').addEventListener('click', () => navigate(lesson + 1));
  byId('back').addEventListener('click', () => navigate(lesson - 1));
  byId('suspend').addEventListener('click', () => finish(false));
  byId('suspend').textContent = text.suspend;
  byId('back').textContent = text.back;
  byId('submit-quiz').textContent = text.submit;
  status.textContent = text.ready;
  retry.textContent = text.retryButton;
  goBack.textContent = text.return;
  retry.addEventListener('click', () => portal?.retry());
  goBack.addEventListener('click', () => {
    window.opener?.focus();
    window.close();
  });
  let unsubscribe;
  if (portal) unsubscribe = portal.subscribe(({state, attempt}) => {
    status.dataset.state = state;
    status.textContent = state === 'saved' && attempt.status !== 'in_progress'
      ? text[attempt.status] + ' · ' + attempt.score + ' / 100' : text[state];
    retry.hidden = state !== 'retry';
    if (['conflict', 'unavailable', 'disconnected'].includes(state)) {
      ended = true;
      byId('steps').hidden = form.hidden = true;
      goBack.hidden = state === 'disconnected';
      status.tabIndex = -1;
      status.focus();
    }
  });
  window.addEventListener('pagehide', () => {
    unsubscribe?.();
    finish(false);
  }, {once: true});
  showLesson(false);
  byId('course-body').hidden = false;
})();
