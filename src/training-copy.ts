import type { TrainingChoice, TrainingQuestion } from './training-contract';

export const trainingPath = '/training';
export const trainingProjectPath = '/projects/training-flow';
export const trainingCoursePath = '/samples/training-course/index.html';
export const trainingPackagePath = '/samples/training-course/safe-csv-import-scorm12.zip';
export const trainingSourceUrl = 'https://github.com/Hadezu/training-workflow-demo';

export const trainingCopy = {
  pl: {
    title: 'Bezpieczny import CSV',
    meta: 'Uruchom krótki kurs SCORM 1.2. Zapisz postęp, wznów lekcję i rozwiąż quiz. Po ukończeniu pobierzesz raport, a po zaliczeniu także certyfikat demo.',
    intro: 'Sprawdź, jak uczestnik przechodzi szkolenie, wraca do zapisanej lekcji i otrzymuje wynik. Po ukończeniu próby pobierzesz raport, a po zaliczeniu także certyfikat demo.',
    privacy: 'Próby działają w tej przeglądarce bez konta. Wygasają po 24 godzinach.',
    player: 'Kurs otwiera się w nowej karcie. Zostaw panel otwarty, aby zapisywać postęp.',
    section: 'Twoja próba',
    history: 'Historia prób',
    loading: 'Wczytywanie prób…',
    empty: 'Tutaj pojawi się postęp po utworzeniu pierwszej próby.',
    emptyHistory: 'Brak prób w tej przeglądarce.',
    historyLimit: 'Ostatnie 30 prób w tej przeglądarce.',
    historyDownload: 'Pobierz historię prób (CSV)',
    historyDownloading: 'Pobieranie historii prób…',
    historyDownloadError: 'Nie udało się pobrać historii prób. Spróbuj ponownie.',
    newAttempt: 'Nowa próba',
    open: 'Otwórz kurs',
    resume: 'Wznów kurs',
    retry: 'Ponów zapis',
    refresh: 'Wczytaj zapisany stan',
    refreshHint: 'Wczytanie stanu odrzuci niezapisane zmiany z tego okna.',
    retryLoad: 'Spróbuj ponownie',
    popup: 'Przeglądarka zablokowała nową kartę. Zezwól tej stronie na otwieranie okien i spróbuj ponownie.',
    serviceError: 'Nie udało się połączyć z panelem szkolenia.',
    runtimeError: 'Nie udało się wczytać odtwarzacza. Przeładuj stronę, aby spróbować ponownie.',
    runtimeLoading: 'Wczytywanie odtwarzacza…',
    ready: 'Gotowe do uruchomienia',
    pending: 'Zapisywanie na serwerze…',
    saved: 'Zapisano na serwerze',
    conflict: 'Ta próba zmieniła się w innym oknie.',
    unavailable: 'Ta próba jest już niedostępna.',
    disconnected: 'Odtwarzacz rozłączony.',
    retryStatus: 'Zapis niepotwierdzony.',
    status: {in_progress: 'W toku', passed: 'Zaliczono', failed: 'Nie zaliczono'},
    locations: {intro: 'Chroń dane źródłowe', review: 'Sprawdź dane przed importem', quiz: 'Zweryfikuj import i rozwiąż quiz'},
    visited: 'Odwiedzone lekcje',
    checkpoint: 'Zapisana lekcja',
    updated: 'Ostatnia zmiana',
    noResult: 'Wynik pojawi się po wysłaniu quizu.',
    confirmed: 'Wynik potwierdzony przez serwer',
    tryAgainHint: 'Sprawdź, co warto powtórzyć, i rozpocznij nową próbę.',
    report: 'Pobierz raport CSV',
    certificate: 'Otwórz certyfikat DEMO',
    backToCase: 'Szkolenia dla zespołów',
    project: {
      title: 'Szkolenia dla zespołów z potwierdzeniem ukończenia',
      hubTitle: 'Szkolenia dla zespołów',
      status: 'Działające demo',
      summary: 'Wypróbuj kurs SCORM 1.2 o bezpiecznym imporcie CSV. Wznów lekcję, rozwiąż quiz i pobierz raport z własnej próby.',
      try: 'Wypróbuj szkolenie',
      contact: 'Opisz szkolenie dla zespołu',
      resultAlt: 'Panel kursu Bezpieczny import CSV z wynikiem 100 na 100, raportem CSV i certyfikatem DEMO.',
      resultCaption: 'Wynik przykładowej próby w autorskim demo na danych syntetycznych. Po ukończeniu próby pobierzesz raport CSV, a po zaliczeniu otworzysz także certyfikat DEMO.',
      audienceTitle: 'Kiedy przydaje się taki system?',
      audience: 'Gdy nowi pracownicy, partnerzy lub dostawcy muszą poznać tę samą procedurę. Uczestnik wraca do przerwanej lekcji. W portalu dla firmy koordynator może śledzić postępy zespołu.',
      flowTitle: 'Sprawdź ścieżkę uczestnika',
      flow: [
        ['Uruchom kurs', 'Przejdź przez lekcje o bezpiecznym imporcie CSV.'],
        ['Przerwij i wznów', 'Zamknij kurs, wróć do panelu i otwórz ostatnią zapisaną lekcję.'],
        ['Zobacz wynik', 'Sprawdź odpowiedzi i wyjaśnienia po quizie. Możesz rozpocząć nową próbę, pobrać raport CSV lub po zaliczeniu otworzyć certyfikat DEMO. Pobierz też historię maksymalnie 30 nieprzeterminowanych prób z tej przeglądarki w CSV.'],
      ],
      scopeTitle: 'Co mogę dostarczyć dla Twojej firmy',
      scope: [
        'Portal ze szkoleniami opartymi na Twoich materiałach i regułach zaliczenia.',
        'Przypisywanie kursów zespołom i raport dopasowany do pracy osoby prowadzącej szkolenia.',
        'Integrację z istniejącym systemem, ze wspólnie uzgodnionymi scenariuszami odbioru.',
      ],
      acceptanceTitle: 'Co możemy sprawdzić przy odbiorze',
      acceptance: 'Na próbkach kursów i danych sprawdzimy wznowienie szkolenia, obliczenie wyniku, dostęp do raportu według roli oraz obsługę przerwanego zapisu. Zakres kont, kursów, dostępów i wsparcia uzgodnimy przed realizacją.',
      demoTitle: 'Zakres demonstracji',
      demo: 'Jeden autorski kurs, anonimowe próby, historia dostępna w tej przeglądarce i certyfikat pokazowy. To własny projekt portfolio. Wdrożenie u klienta i zgodność z jego LMS podlegają osobnemu odbiorowi.',
      package: 'Pobierz pakiet SCORM 1.2 (ZIP)',
      source: 'Zobacz kod na GitHubie',
      service: 'Aplikacje wewnętrzne',
      ctaTitle: 'Jaką procedurę ma opanować Twój zespół?',
      ctaText: 'Napisz, kto będzie się szkolić, jakie materiały już masz i co ma zobaczyć osoba odpowiedzialna za szkolenia.',
    },
  },
  en: {
    title: 'Safe CSV imports',
    meta: 'Launch a short SCORM 1.2 course. Save progress, resume a lesson and take the quiz. Completion unlocks the report; passing also unlocks the demo certificate.',
    intro: 'Follow a learner through a course, pick up a saved lesson, and get a confirmed result. Finishing the attempt unlocks the report. Passing also unlocks a demo certificate.',
    privacy: 'Attempts stay with this browser without an account and expire after 24 hours.',
    player: 'The course opens in a new tab. Keep this dashboard open so progress can be saved.',
    section: 'Your attempt',
    history: 'Attempt history',
    loading: 'Loading attempts…',
    empty: 'Progress will appear here after you start an attempt.',
    emptyHistory: 'There are no attempts in this browser.',
    historyLimit: 'The 30 most recent attempts in this browser.',
    historyDownload: 'Download attempt history (CSV)',
    historyDownloading: 'Downloading attempt history…',
    historyDownloadError: 'Could not download attempt history. Try again.',
    newAttempt: 'New attempt',
    open: 'Open course',
    resume: 'Resume course',
    retry: 'Retry save',
    refresh: 'Load saved state',
    refreshHint: 'Loading the saved state discards unconfirmed changes in this window.',
    retryLoad: 'Try again',
    popup: 'Your browser blocked the new tab. Allow pop-ups from this page and try opening the course again.',
    serviceError: 'Could not reach the training dashboard.',
    runtimeError: 'The player could not load. Reload this page to try again.',
    runtimeLoading: 'Loading the player…',
    ready: 'Ready to launch',
    pending: 'Saving to the server…',
    saved: 'Saved on the server',
    conflict: 'This attempt changed in another window.',
    unavailable: 'This attempt is no longer available.',
    disconnected: 'Player disconnected.',
    retryStatus: 'Save unconfirmed.',
    status: {in_progress: 'In progress', passed: 'Passed', failed: 'Failed'},
    locations: {intro: 'Protect the source', review: 'Review the import', quiz: 'Verify and take the quiz'},
    visited: 'Lessons visited',
    checkpoint: 'Saved lesson',
    updated: 'Last updated',
    noResult: 'Your result appears after you submit the quiz.',
    confirmed: 'Result confirmed by the server',
    tryAgainHint: 'Review the missed answers, then start a new attempt.',
    report: 'Download report CSV',
    certificate: 'Open DEMO certificate',
    backToCase: 'Team training',
    project: {
      title: 'Team training with completion tracking',
      hubTitle: 'Team training with completion tracking',
      status: 'Working demo',
      summary: 'Try a SCORM 1.2 onboarding course on safe CSV imports. Resume a lesson, take the quiz and download a report for your attempt.',
      try: 'Try the training course',
      contact: 'Discuss training for your team',
      resultAlt: 'Safe CSV imports dashboard showing a score of 100 out of 100, a CSV report, and a DEMO certificate.',
      resultCaption: 'An example result from the original portfolio demo using synthetic data. Completing an attempt unlocks the CSV report. Passing also unlocks the DEMO certificate.',
      audienceTitle: 'When would you use it?',
      audience: 'New employees, partners, or suppliers may all need to learn the same procedure. Learners can return to an interrupted lesson. A tailored portal can give the coordinator a view of team progress.',
      flowTitle: 'Try the learner journey',
      flow: [
        ['Launch the course', 'Work through the lessons on safe CSV imports.'],
        ['Leave and resume', 'Close the course, return to the dashboard, and reopen your last saved lesson.'],
        ['Check the result', 'Review your answers and explanations after the quiz. Start a fresh attempt, download the CSV report, or open the DEMO certificate after passing. You can also download this browser’s 30 most recent unexpired attempts as a CSV.'],
      ],
      scopeTitle: 'What I can build for your business',
      scope: [
        'A training portal with your materials and completion rules.',
        'Course assignments for teams and reports that fit the training coordinator’s work.',
        'An integration with an existing system, with acceptance scenarios agreed together.',
      ],
      acceptanceTitle: 'What we can verify at handover',
      acceptance: 'With sample courses and data, we can verify resume, result calculation, role-based report access, and recovery from an interrupted save. We agree the scope for accounts, courses, access, and support before implementation.',
      demoTitle: 'Demo scope',
      demo: 'One original course, anonymous attempts, history available in this browser, and a demonstration certificate. This is a portfolio project. Deployment and compatibility with your LMS are verified separately during acceptance.',
      package: 'Download the SCORM 1.2 package (ZIP)',
      source: 'View the source on GitHub',
      service: 'Internal applications',
      ctaTitle: 'What procedure should your team learn?',
      ctaText: 'Tell me who will take the training, the materials you already have, and what the training coordinator needs to see.',
    },
  },
};

type QuizReviewCopy = {
  open: string;
  title: string;
  loading: string;
  loadError: string;
  unavailable: string;
  retry: string;
  correct: string;
  incorrect: string;
  selected: string;
  expected: string;
  questions: Record<TrainingQuestion, {
    topic: string;
    options: Record<TrainingChoice, string>;
    why: string;
  }>;
};

// Labels describe the choices from the fixed safe-data-import course version 1.0.
export const trainingQuizCopy: Record<keyof typeof trainingCopy, QuizReviewCopy> = {
  pl: {
    open: 'Sprawdź odpowiedzi',
    title: 'Omówienie odpowiedzi',
    loading: 'Wczytywanie odpowiedzi…',
    loadError: 'Nie udało się wczytać omówienia. Wynik próby jest zapisany.',
    unavailable: 'Omówienie tej próby jest niedostępne. Odśwież panel, aby wczytać bieżące próby.',
    retry: 'Ponów wczytywanie',
    correct: 'Poprawna',
    incorrect: 'Niepoprawna',
    selected: 'Twoja odpowiedź',
    expected: 'Poprawna odpowiedź',
    questions: {
      q1: {
        topic: 'Identyfikatory z zerami na początku',
        options: {a: 'Zamienić go na 417', b: 'Wczytać kolumnę jako tekst', c: 'Usunąć go z pliku'},
        why: 'Typ tekstowy zachowuje zera na początku. Klucze 00417 i 417 mogą wskazywać różne rekordy.',
      },
      q2: {
        topic: 'Powtórzony klucz',
        options: {a: 'Zawsze zachować pierwszy wiersz', b: 'Zaimportować oba bez sprawdzenia', c: 'Oznaczyć konflikt i wyjaśnić go'},
        why: 'Pokaż oba wiersze właścicielowi danych, aby podjął decyzję na podstawie źródła.',
      },
      q3: {
        topic: 'Brak wymaganego pola',
        options: {a: 'Odłożyć go z podaną przyczyną', b: 'Wpisać losową wartość', c: 'Pominąć go bez śladu'},
        why: 'Powód odrzucenia pozwala poprawić wiersz i ponownie go wczytać.',
      },
      q4: {
        topic: 'Kontrola po imporcie',
        options: {a: 'Sprawdzić tylko nagłówki', b: 'Porównać liczby rekordów i uzgodnione sumy', c: 'Polegać na komunikacie o zakończeniu'},
        why: 'Porównaj liczby i sumy z eksportem. Wyjaśnij różnice i uwzględnij odłożone wiersze.',
      },
      q5: {
        topic: 'Dane używane w próbie',
        options: {a: 'Pełny eksport danych klientów', b: 'Dane z prywatnej skrzynki', c: 'Dane syntetyczne lub zanonimizowane'},
        why: 'Próbka o tej samej strukturze pozwala sprawdzić import bez udostępniania danych klientów.',
      },
    },
  },
  en: {
    open: 'Review quiz answers',
    title: 'Quiz answer review',
    loading: 'Loading quiz answers…',
    loadError: 'Could not load the review. Your result is saved.',
    unavailable: 'This review is unavailable. Reload the dashboard to see your current attempts.',
    retry: 'Retry loading answers',
    correct: 'Correct',
    incorrect: 'Incorrect',
    selected: 'Your answer',
    expected: 'Correct answer',
    questions: {
      q1: {
        topic: 'Identifiers with leading zeros',
        options: {a: 'Convert it to 417', b: 'Import the column as text', c: 'Remove it from the file'},
        why: 'Text preserves the leading zeros. Keys 00417 and 417 can identify different records.',
      },
      q2: {
        topic: 'Duplicate keys',
        options: {a: 'Always keep the first row', b: 'Import both rows without checking', c: 'Flag the conflict and resolve it'},
        why: 'Show both rows to the data owner so they can decide using the source records.',
      },
      q3: {
        topic: 'Missing required fields',
        options: {a: 'Set it aside and record why', b: 'Insert a random value', c: 'Drop it without a record'},
        why: 'Recording the reason lets you correct the row and import it again.',
      },
      q4: {
        topic: 'Checking the imported data',
        options: {a: 'Check only the headers', b: 'Compare record counts and agreed totals', c: 'Rely on the completion message'},
        why: 'Compare counts and totals with the export. Explain differences and account for the rows you set aside.',
      },
      q5: {
        topic: 'Data for trial runs',
        options: {a: 'A full export of customer data', b: 'Data from a private inbox', c: 'Synthetic or sanitized data'},
        why: 'A sample with the same structure lets you test the import without sharing customer records.',
      },
    },
  },
};
