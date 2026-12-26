import type { Texts } from '@/strings';
import { isolate, ltr } from '@/strings/direction';

// Arabic cardinal forms for whole counts (spec 023, FR-003).
export function arabicPlural(n: number): 'zero' | 'one' | 'two' | 'few' | 'many' | 'other' {
  if (n === 0) return 'zero';
  if (n === 1) return 'one';
  if (n === 2) return 'two';
  const last = n % 100;
  if (last >= 3 && last <= 10) return 'few';
  if (last >= 11) return 'many';
  return 'other';
}

// One and two are expressed by the noun phrase itself. The dual ending depends on the surrounding sentence.
function count(n: number, one: string, two: string, few: string, singular: string, many = singular) {
  switch (arabicPlural(n)) {
    case 'one': return one;
    case 'two': return two;
    case 'few': return `${n} ${few}`;
    case 'many': return `${n} ${many}`;
    case 'zero':
    case 'other': return `${n} ${singular}`;
  }
}

const items = (n: number, dual = 'عنصرين') => count(n, 'عنصر واحد', dual, 'عناصر', 'عنصر', 'عنصرًا');
const videos = (n: number, dual: string) => count(n, 'مقطع فيديو واحد', dual, 'مقاطع فيديو', 'مقطع فيديو');
const remaining = (n: number) => n ? `تبقّى ${items(n, 'عنصران')}` : 'لم يتبقّ شيء';

export const ar: Texts = {
  stepFrom: 'من',
  stepPick: 'اختيار',
  stepTo: 'إلى',
  oldTitle: 'الحساب القديم',
  newTitle: 'الحساب الجديد',
  switchAccount: 'تبديل',
  signOut: 'تسجيل الخروج',
  allow: 'السماح',
  allowOtherAccount: 'استخدم حسابك الجديد هنا أيضًا.',
  loading: 'جارٍ تحميل قائمتك…',
  loadPartial: 'تعذّر تحميل بعض العناصر. يمكنك نقل الباقي.',
  reload: 'إعادة التحميل',
  reloading: 'جارٍ إعادة التحميل…',
  reloadHint: 'يقرأ القائمة من حسابك القديم مرة أخرى.',
  reloadWaitHint: 'انتظر حتى ينتهي النقل.',
  reloadPartial: 'تعذّر تحميل بعض العناصر. أُعيد تحميل الباقي.',
  notYourOld: 'هذا ليس حسابك القديم. سجّل الدخول إلى حسابك القديم لإعادة التحميل.',
  reloadSignsOutNew: 'ستحتاج بعد ذلك إلى تسجيل الدخول إلى حسابك الجديد مرة أخرى.',
  goOn: 'متابعة',
  allowAgainHint: 'يسجّل التطبيق الدخول إلى حسابك القديم لقراءة هذه العناصر مرة أخرى.',
  copyCode: 'نسخ الرمز',
  browserCountdown: (n: number) => `يفتح المتصفح بعد ${n} ث`,
  waitingForYou: 'في انتظار موافقتك في المتصفّح…',
  signInFailed: 'لم يكتمل تسجيل الدخول. حاول مرة أخرى.',
  needsOldLine: 'سجّل الدخول إلى حسابك القديم لنقل هذه العناصر.',
  allowOldOther: 'استخدم حسابك القديم هنا.',
  notFound: 'لم نعثر على هذا الحساب. تحقّق من الاسم.',
  notEmail: 'أدخل اسم المستخدم بدلًا من بريدك الإلكتروني.',
  notSupported: 'يدعم Magpie حاليًا الحسابات التي تستضيفها Bluesky فقط.',
  unavailable: 'تعذّرت قراءة بيانات هذا الحساب الآن.',
  sameAsOld: 'هذا حسابك القديم. اختر حسابًا آخر.',
  sameAsNew: 'هذا حسابك الجديد. اختر حسابًا آخر.',
  pickLocked: 'سجّل الدخول إلى حسابك القديم أولًا',
  all: 'الكل',
  needNewAccount: 'سجّل الدخول إلى حسابك الجديد أولًا',
  signingIn: 'جارٍ تسجيل الدخول…',
  moving: 'جارٍ النقل…',
  moved: 'تم النقل',
  couldntMove: 'تعذّر النقل',
  alreadyThere: 'موجود مسبقًا',
  offline: 'لا يوجد اتصال بالإنترنت. حاول مرة أخرى عند عودة الاتصال.',
  signInAgain: 'انتهت جلستك. سجّل الدخول مرة أخرى للمتابعة.',
  continueMove: 'متابعة',
  unfinished: 'عمليات نقل غير مكتملة',
  deleteProgress: 'حذف',
  deleteAll: 'حذف بيانات Magpie على هذا الجهاز',
  privacyPolicy: 'سياسة الخصوصية',
  deleteAllAsk: 'سيُحذف كل ما حفظه التطبيق على هذا الهاتف. لا يمكن التراجع عن هذا الإجراء.',
  cancel: 'إلغاء',
  save: 'حفظ',
  saveProgressTitle: (platform) => `هل تريد حفظ تقدّمك في النقل على ${isolate(platform)}؟`,
  reminderAsk: 'هل نذكّرك عندما يصبح بإمكانك نقل الباقي؟',
  yes: 'نعم',
  no: 'لا',
  settings: 'الإعدادات',
  back: 'رجوع',
  home: 'الرئيسية',
  sectionAutomatic: 'نقل تلقائي',
  sectionGuided: 'نقل بخطوات إرشادية',
  chooseLanguage: 'اختر لغتك',
  changeLanguageLater: 'يمكنك تغيير اللغة لاحقًا في الإعدادات.',
  followPhone: 'استخدام لغة الهاتف',
  language: 'اللغة',
  look: 'المظهر',
  light: 'فاتح',
  dark: 'داكن',
  auto: 'تلقائي',
  learnMore: 'معرفة المزيد',
  couldntOpenPage: 'تعذّر فتح الصفحة.',
  moveExpired: 'حُذفت عملية نقل مرّ عليها أكثر من 30 يومًا. ابدأ من جديد. ستظهر العناصر التي نُقلت من قبل بحالة «موجود مسبقًا».',
  agree: 'بتسجيل الدخول، توافق على {terms} وعلى {privacy} الخاصة بتطبيق Magpie.',
  dontSave: 'عدم الحفظ',
  noChannel: 'أنشئ قناة على YouTube بحسابك الجديد، ثم اضغط على «متابعة».',
  githubPaused: 'أوقف GitHub نشاط حسابك مؤقتًا. حاول لاحقًا.',
  blueskyPaused: 'أوقفت منصة Bluesky نشاط حسابك مؤقتًا. حاول لاحقًا.',

  stepStates: { current: 'الخطوة الحالية', done: 'مكتملة', locked: 'مقفلة', notStarted: 'لم تبدأ بعد' },

  kinds: {
    channel: 'القنوات',
    playlist: 'قوائم التشغيل',
    repo: 'المستودعات المميّزة بنجمة',
    list: 'القوائم',
    blueskyList: 'القوائم',
    gist: 'مقتطفات Gist',
    person: 'الأشخاص',
    block: 'الحسابات المحظورة',
    mute: 'الحسابات المكتومة',
    feed: 'الخلاصات',
  },

  reasons: {
    accountDeleted: 'حُذف الحساب.',
    deletedOrPrivate: 'هذا العنصر محذوف أو خاص.',
    githubRefused: 'لم يسمح GitHub بنقل هذا العنصر.',
    githubListFailed: 'تعذّر على GitHub إنشاء هذه القائمة.',
    blueskyRefused: 'لم تسمح منصة Bluesky بنقل هذا العنصر.',
    blueskyNoAccess: 'ليس لدى Magpie إذن للوصول إلى هذا العنصر.',
    youtubePlaylistRefused: 'لم يسمح YouTube بنقل قائمة التشغيل هذه.',
    leftOut: (n) => n ? `تم استبعاد ${items(n)}` : 'لم يُستبعد أي عنصر',
    videosSkipped: (n) => n ? `تعذّرت إضافة ${videos(n, 'مقطعَي فيديو')}` : 'لم يُتخطَّ أي مقطع فيديو',
    movedAs: (name) => `تم النقل باسم ${isolate(name)}`,
  },

  accountAction: (action, title) => `${action}، ${title}`,
  signInFor: (signIn, title) => `${signIn}، ${title}`,
  allowKind: (heading) => `السماح بالوصول إلى ${heading}`,
  allOfKind: (heading) => `كل ${heading}`,
  deleteNamed: (label) => `حذف عملية النقل، ${label}`,

  continueLeft: (n) => `متابعة، ${remaining(n)}`,
  continueLabel: (name, n) => `متابعة النقل على ${isolate(name)}، ${remaining(n)}`,
  aboutLimits: (name) => `حول حدود النقل على ${isolate(name)}`,
  learnMoreLabel: (name) => `معرفة المزيد عن حدود النقل على ${isolate(name)}`,
  reloaded: (added, removed) => {
    const parts = [
      added > 0 && `أُضيف ${items(added, 'عنصران')}`,
      removed > 0 && `أُزيل ${items(removed, 'عنصران')}`,
    ].filter(Boolean);
    return parts.length ? `أُعيد التحميل. ${parts.join('، و')}.` : 'أُعيد التحميل. لم يتغيّر شيء.';
  },
  signInTo: (handle) => `سجّل الدخول إلى ${ltr(handle)} للمتابعة.`,
  wrongAccount: (handle) => `تحتاج إلى حساب ${ltr(handle)}. اختر هذا الحساب.`,
  timeLeftText: (seconds, adds, perHour) => {
    if (adds > perHour) return 'أكثر من جلسة واحدة';
    if (seconds < 60) return 'أقل من دقيقة';
    return `نحو ${count(Math.ceil(seconds / 60), 'دقيقة واحدة', 'دقيقتين', 'دقائق', 'دقيقة')}`;
  },
  needAccess: (heading) => `يحتاج Magpie إلى إذن إضافي لنقل ${heading}.`,
  pickedCounter: (picked, total) => `المحدّد: ${picked} من ${total}`,
  itemsLeft: (oldName, newName, left) => `${isolate(oldName)} ← ${newName === null ? 'لم تختر الحساب الجديد بعد' : isolate(newName)} · ${remaining(left)}`,
  summary: (s) => {
    const parts = [`تم النقل: ${s.moved}`];
    if (s.alreadyThere) parts.push(`موجود مسبقًا: ${s.alreadyThere}`);
    if (s.couldntMove) parts.push(`تعذّر النقل: ${s.couldntMove}`);
    if (s.waiting) parts.push(`قيد الانتظار: ${s.waiting}`);
    return parts.join(' · ');
  },
  videoCount: (n) => videos(n, 'مقطعا فيديو'),
  videosDone: (done, total) => `مقاطع الفيديو: ${done} من ${total}`,
  signInCodeHint: (role) =>
    role === 'new'
      ? 'قد يعرض GitHub حسابك القديم. اضغط على صورتك، ثم على «Switch account» لاستخدام حسابك الجديد.'
      : 'قد يعرض GitHub حسابك الجديد. اضغط على صورتك، ثم على «Switch account» لاستخدام حسابك القديم.',
  codeLabel: (code) => `الرمز ${ltr(code.split('').map((c) => c === '-' ? 'شرطة' : c).join(' '))}`,

  youtube: {
    accessButton: 'إدارة إذن الوصول إلى YouTube في حساب Google',
    signIn: 'تسجيل الدخول باستخدام Google',
    oldHint: 'الحساب الذي تتابع منه قنواتك الآن',
    newHint: 'الحساب الذي تريد نقل قنواتك إليه',
    searchPlaceholder: 'البحث عن قنوات',
    noItems: 'هذا الحساب غير مشترك في أي قناة بعد',
    needPick: 'اختر قناة واحدة على الأقل',
    later: 'غدًا',
    limitReached: 'يحدّد YouTube عدد القنوات التي يمكن لتطبيق Magpie نقلها يوميًا. بلغنا حدّ اليوم.',
    reminderBody: 'يمكنك الآن نقل بقية قنواتك.',
    moveButton: (_n, byKind) => {
      const parts = [
        byKind.channel && count(byKind.channel, 'قناة واحدة', 'قناتين', 'قنوات', 'قناة'),
        byKind.playlist && count(byKind.playlist, 'قائمة تشغيل واحدة', 'قائمتَي تشغيل', 'قوائم تشغيل', 'قائمة تشغيل'),
      ].filter(Boolean);
      return `نقل ${parts.join(' و') || '0 قناة'}`;
    },
    notAffiliated: 'تطبيق Magpie ليس من تطوير YouTube أو Google ولا يرتبط بأي منهما. علامة YouTube التجارية مملوكة لشركة Google LLC.',
    withKind: {
      playlist: {
        searchPlaceholder: 'البحث عن قنوات وقوائم تشغيل',
        needPick: 'اختر قناة أو قائمة تشغيل على الأقل',
        limitReached: 'يحدّد YouTube عدد القنوات ومقاطع الفيديو التي يمكن لتطبيق Magpie نقلها يوميًا. بلغنا حدّ اليوم.',
        reminderBody: 'يمكنك الآن نقل بقية قنواتك وقوائم التشغيل.',
      },
    },
  },
  github: {
    signIn: 'تسجيل الدخول باستخدام GitHub',
    oldHint: 'الحساب الذي تحفظ فيه نجومك وتتابع منه الآخرين الآن',
    newHint: 'الحساب الذي تريد نقل نجومك ومتابعاتك إليه',
    searchPlaceholder: 'بحث',
    noItems: 'لا يتابع هذا الحساب أي شيء بعد',
    needPick: 'اختر عنصرًا واحدًا على الأقل',
    later: 'لاحقًا',
    limitReached: 'يحدّد GitHub عدد العناصر التي يمكن لتطبيق Magpie نقلها كل ساعة. على التطبيق الانتظار قليلًا.',
    reminderBody: 'يمكنك الآن نقل الباقي.',
    moveButton: (n) => `نقل ${items(n)}`,
    notAffiliated: `تطبيق Magpie ليس من تطوير GitHub ولا يرتبط به. تملك شركة ${ltr('GitHub, Inc.')} علامة GitHub التجارية.`,
    accessNote: 'ينتهي إذن وصول Magpie تلقائيًا خلال 8 ساعات. لإنهائه الآن، افتح إعدادات GitHub.',
    accessButton: 'إدارة إذن وصول Magpie على GitHub',
  },
  bluesky: {
    signIn: 'تسجيل الدخول باستخدام Bluesky',
    oldHint: 'الحساب الذي تتابع منه الآخرين الآن',
    newHint: 'الحساب الذي تريد نقل متابعاتك إليه',
    searchPlaceholder: 'بحث',
    noItems: 'لا يتابع هذا الحساب أي شيء بعد',
    needPick: 'اختر عنصرًا واحدًا على الأقل',
    later: 'لاحقًا',
    limitReached: 'تحدّد منصة Bluesky عدد العناصر التي يمكن لتطبيق Magpie نقلها كل ساعة وكل يوم. على التطبيق الانتظار قليلًا.',
    reminderBody: 'يمكنك الآن نقل الباقي.',
    moveButton: (n) => `نقل ${items(n)}`,
    notAffiliated: 'تطبيق Magpie ليس من تطوير منصة Bluesky ولا يرتبط بها. تملك شركة Bluesky Social PBC اسم Bluesky وشعار الفراشة.',
    accessNote: 'ينتهي إذن وصول Magpie تلقائيًا خلال ساعة.',
    handleLabel: 'اسم المستخدم على Bluesky',
    handlePlaceholder: 'name.bsky.social',
    newHandleLabel: 'اسم المستخدم أو البريد الإلكتروني',
    newHandlePlaceholder: 'اسم المستخدم أو البريد الإلكتروني (اختياري)',
    changeOld: 'تغيير',
  },
};
