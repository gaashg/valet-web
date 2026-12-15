// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Every UI string, in Hebrew (design 11.2, 11.5). Keep the text gender-neutral:
// verbs in the infinitive on buttons, first person past for what a resident
// marks ("פיניתי"), and plural for greetings.
// Another language later means another file with the same shape.

export const he = {
  appName: "שכנייה",
  /** A screen's browser-tab title; %s is the screen. */
  titleTemplate: "%s · שכנייה",

  common: {
    next: "להמשיך",
    back: "חזרה",
    retry: "לנסות שוב",
    undo: "לבטל",
    cancel: "ביטול",
    confirm: "כן, להמשיך",
    close: "לסגור",
    loading: "רגע...",
    save: "לשמור",
    genericError: "משהו השתבש. אפשר לנסות שוב.",
    rateLimited: "בוצעו יותר מדי ניסיונות התחברות. נא לנסות שוב בעוד כמה דקות.",
    unavailable: "השרת לא זמין כרגע. נא לנסות שוב מאוחר יותר.",
    logout: "יציאה מהחשבון",
    required: "שדה חובה.",
    network: "אין חיבור לשרת. נא לנסות שוב מאוחר יותר.",
  },

  offline: {
    banner: "אין חיבור לשרת",
    detail: "יהיה אפשר לבצע פעולות כשהחיבור לשרת יחזור.",
    pageTitle: "אין חיבור",
    pageBody: "האפליקציה תתעדכן כשהחיבור לשרת יחזור.",
  },

  // A reload failed and the screen shows what it had (CR-7).
  stale: {
    banner: "המסך לא התעדכן.",
  },

  nav: {
    label: "ניווט ראשי",
    home: "בית",
    search: "חיפוש",
    mySpot: "החנייה שלי",
    history: "היסטוריה",
  },

  header: {
    profile: "פרופיל והגדרות",
    hello: (name: string) => `שלום, ${name}`,
    helloNoName: "שלום",
    bell: (count: number) => (count > 0 ? `התראות, ${count} חדשות` : "התראות"),
    search: "חיפוש חנייה",
  },

  welcome: {
    tagline: "חניות פנויות בבניין, בין שכנים.",
    points: [
      "מה פנוי עכשיו",
      "הזמנה בלחיצה, בלי לחכות לאישור",
      "פרסום החנייה כשהיא ריקה",
    ],
    login: "כניסה",
    signup: "הרשמה",
    inviteHint: "קיבלת הזמנה מוועד הבית? הקישור במייל מוביל ישירות להרשמה.",
  },

  fields: {
    email: "מייל",
    password: "סיסמה",
    newPassword: "סיסמה חדשה",
    fullName: "שם מלא",
    phone: "טלפון",
    joinCode: "קוד הבניין",
    mfaCode: "קוד מאפליקציית האימות",
    emailCode: "הקוד כפי שמופיע במייל",
    // After a field that must be filled (the personal details).
    requiredMark: "(חובה)",
  },

  // The code in every auth email, typed instead of opening the link (CR-1).
  emailCode: {
    title: "מייל נשלח",
    hint: "אפשר ללחוץ על הקישור במייל או להקליד כאן את הקוד שהוא מכיל. הקוד דרוש באפליקציה שהותקנה באייפון: הקישור נפתח בדפדפן.",
    submit: "אימות",
    invalid: "הקוד אינו נכון או שכבר לא בתוקף. נא לבקש מייל חדש.",
    back: "לשנות את המייל",
  },

  login: {
    title: "כניסה",
    submit: "להיכנס",
    magicLink: "שלחו לי קישור",
    forgot: "שכחתי סיסמה",
    noAccount: "אין עדיין חשבון?",
    toSignup: "להרשמה",
    emailFirst: "יש למלא את כתובת המייל, ואז לבחור.",
    invalidCredentials: "כתובת המייל או הסיסמה לא נכונים.",
    emailNotConfirmed: "יש לאשר קודם את המייל. הקישור נשלח לתיבת הדואר.",
    resendConfirm: "לשלוח שוב את מייל האישור",
    linkSent: "אם קיים חשבון עם המייל הזה, נשלחו אליו קישור וקוד לכניסה.",
    resetSent: "אם יש חשבון עם המייל הזה, נשלחו אליו קישור וקוד לאיפוס הסיסמה.",
    mfaTitle: "אימות דו-שלבי",
    mfaHint: "הקוד בן 6 ספרות, מאפליקציית האימות בטלפון.",
    mfaSubmit: "אימות",
    mfaInvalid: "הקוד אינו נכון. נא לנסות שוב.",
  },

  signup: {
    title: "הרשמה",
    stepOf: (step: number, total: number) => `שלב ${step} מתוך ${total}`,
    accountTitle: "יצירת חשבון",
    passwordOptional: "סיסמה (לא חובה)",
    passwordHint:
      "10 תווים לפחות. אפשר גם בלי סיסמה, ולהיכנס כל פעם עם קישור במייל.",
    passwordTooShort: "הסיסמה צריכה להיות באורך 10 תווים לפחות.",
    passwordTooLong: "הסיסמה ארוכה מדי.",
    passwordCommon: "זו סיסמה נפוצה שקל לנחש. כדאי לבחור אחרת, למשל כמה מילים יחד.",
    createAccount: "ליצור חשבון",
    haveAccount: "כבר יש חשבון?",
    toLogin: "לכניסה",
    checkEmailTitle: "נשאר לאשר את המייל",
    checkEmailBody: "נשלח מייל עם קישור וקוד אל",
    checkEmailNext: "הקישור או הקוד ממשיכים את ההרשמה.",
    resend: "לשלוח שוב",
    resent: "נשלח שוב.",
    buildingTitle: "בניין וחנייה",
    joinCodeHint: "הקוד נמצא אצל ועד הבית.",
    checkCode: "בדיקת הקוד",
    invalidCode: "הקוד לא נמצא. כדאי לבדוק אותו מול ועד הבית.",
    building: (name: string) => `הבניין: ${name}`,
    chooseSpots: "החניות שלי",
    chooseSpotsHint: "אפשר לבחור יותר מחנייה אחת.",
    noSpot: "אין לי חנייה",
    noSpotsListed: "אין חניות ברשימה של הבניין.",
    pickSpotOrNone: 'צריך לבחור חנייה, או "אין לי חנייה".',
    detailsTitle: "פרטים אישיים",
    phoneHint: "מספר הטלפון הנייד, למשל 050-1234567.",
    invalidPhone: "מספר הטלפון אינו תקין.",
    privacyTitle: "מה נאסף ולמה",
    privacy: [
      "נאספים רק שם, מייל וטלפון. השם והטלפון נשמרים מוצפנים.",
      "הטלפון משמש לקשר בין שני הצדדים של הזמנה, ולפנייה מוועד הבית.",
      "דיירים אחרים רואים את השם והטלפון רק אם יש הזמנה משותפת. ועד הבית רואה אותם תמיד.",
      "אפשר למחוק את החשבון בכל רגע, בלחיצה בפרופיל.",
    ],
    // Design review DR-16: both boxes are required, and the policy version is recorded.
    adult: "הגיל שלי הוא 18 ומעלה",
    consent:
      "קראתי את מדיניות הפרטיות, וידוע לי שהשם ומספר הטלפון שלי יוצגו לשכנים שמזמינים את החנייה שלי, ולשכנים שאת החנייה שלהם אזמין.",
    readPolicy: "לקריאת מדיניות הפרטיות",
    mustAgree: "כדי להמשיך, צריך לסמן את שתי התיבות.",
    finish: "לסיים",
    alreadyMember: "החשבון כבר שייך לבניין הזה.",
  },

  invite: {
    title: "הזמנה לבניין",
    body: (building: string) => `הוזמנת להצטרף למערכת החניות של ${building}.`,
    spots: "החניות בהזמנה",
    noSpots: "ההזמנה בלי חנייה.",
    continue: "להמשיך להרשמה",
    continueLoggedIn: "להמשיך",
    invalid: "הקישור כבר לא בתוקף. אפשר לבקש קישור חדש מוועד הבית.",
    missing: "בקישור חסר חלק. כדאי לפתוח אותו שוב מהמייל.",
  },

  confirm: {
    checking: "בודקים את הקישור...",
    invalid: "הקישור כבר לא בתוקף, או שכבר השתמשו בו.",
    toLogin: "לכניסה",
  },

  reset: {
    title: "סיסמה חדשה",
    submit: "לשמור סיסמה",
    done: "הסיסמה נשמרה.",
    same: "הסיסמה החדשה זהה לקודמת. יש לבחור אחרת.",
    rule: "10 תווים לפחות.",
  },

  // Asking to join with no account (open issue 13). The account is made only when an
  // admin approves.
  joinRequest: {
    title: "בקשת הצטרפות",
    emailHint: "לכאן יישלחו קוד לאימות, ולאחר כך התשובה של ועד הבית.",
    privacy: [
      "נאספים רק שם, מייל וטלפון, והם נשמרים מוצפנים.",
      "רק וועד הבית מטפל בבקשה ורואה את פרטי מגיש הבקשה שהוכנסו.",
      "אם הוועד דוחה את הבקשה, או לא עונה תוך 30 יום, הפרטים נמחקים אוטומטית.",
      "אחרי האישור: דיירים אחרים רואים את השם והטלפון רק במידה ויש הזמנה משותפת.",
    ],
    sendCode: "שליחת הקוד למייל",
    codeTitle: "אימות המייל",
    codeSentTo: "נשלח קוד אל",
    codeHint: "הקוד בתוקף 10 דקות.",
    submit: "שליחת הבקשה",
    sentTitle: "הבקשה נשלחה",
    sentBody: (building: string) => `ועד הבית של ${building} יקבל את הבקשה.`,
    sentNote:
      "אחרי האישור יגיע מייל עם קישור לבחירת סיסמה, ואז אפשר להיכנס. בינתיים אין חשבון, ואין צורך לעשות כלום.",
    done: "סיום",
    hasAccountTitle: "כבר יש חשבון",
    hasAccountBody: "למייל הזה כבר מקושר חשבון. אפשר להיכנס, ולבקש להצטרף לבניין מתוך האפליקציה.",
  },

  pending: {
    title: "ההרשמה ממתינה לאישור",
    body: "תודה! ועד הבית יאשר אותך בקרוב, ונעדכן אותך במייל.",
    building: (name: string) => `הבניין: ${name}`,
    refresh: "לבדוק שוב",
    stillPending: "ההרשמה עדיין ממתינה לאישור.",
  },

  // The name and phone, and "download my data" (design 12.1 screens 3 and 14, DR-12).
  details: {
    title: "הפרטים שלי",
    name: "שם",
    phone: "טלפון",
    none: "לא הוזן",
    edit: "עריכת הפרטים",
    editHelp: "השם והטלפון מוצגים רק למזמין / מציע החנייה. כשהשם משתנה, מנהלי הבניין מקבלים הודעה.",
    saved: "הפרטים נשמרו.",
    download: "הורדת המידע שלי",
    downloadHelp:
      "קובץ עם כל המידע שהמערכת שומרת על החשבון. אפשר להוריד עד 3 פעמים ביום, ועל כל הורדה נשלחת הודעה.",
    downloaded: "הקובץ ירד.",
    fileName: (date: string) => `my-data-${date}.json`,
  },

  inactive: {
    title: "אין גישה לבניין",
    suspended: "הגישה שלך לבניין מושעית. לפרטים אפשר לפנות לוועד הבית.",
    left: "החשבון כבר לא משויך לבניין. לפרטים אפשר לפנות לוועד הבית.",
  },

  profile: {
    title: "פרופיל",
    buildings: "הבניין",
    settingsLink: "פרופיל והגדרות",
    adminLink: "ניהול הבניין",
    systemLink: "ניהול המערכת",
    aboutLink: "אודות ורישיון",
  },

  // The license notices (AGPL section 5(d)). The credits themselves stay in English,
  // exactly as NOTICE has them (lib/about.ts).
  about: {
    title: "אודות ורישיון",
    link: "אודות ורישיון",
    intro:
      "שכנייה היא תוכנה חופשית בקוד פתוח, לשיתוף חניות בין דיירים של בניין אחד.",
    licenseLabel: "הרישיון:",
    licenseTerms:
      "עם תנאי ייחוס נוספים: כל עותק וכל גרסה משונה שומרים על הקרדיט שלמטה.",
    freedom:
      "מותר להשתמש בתוכנה, להעתיק אותה, לשנות אותה ולהפיץ אותה לפי תנאי הרישיון. גרסה ששונתה שרצה כשירות צריכה לתת למשתמשים שלה את קוד המקור שלה.",
    noWarranty: "התוכנה ניתנת כמו שהיא, בלי שום אחריות.",
    readLicense: "לקריאת הרישיון",
    sourceTitle: "קוד המקור",
    appSource: "קוד האפליקציה",
    serverSource: "קוד השרת",
    creditsTitle: "קרדיט",
  },

  // The policy's text is generated into strings/privacy.he.ts (npm run gen:privacy).
  privacy: {
    title: "מדיניות פרטיות",
    link: "מדיניות פרטיות",
  },

  // Asked before anything else, when the person never agreed or the policy changed (DR-16).
  consent: {
    title: "מדיניות הפרטיות",
    first: "לפני שממשיכים, צריך לאשר את מדיניות הפרטיות.",
    changed: "מדיניות הפרטיות עודכנה. כדי להמשיך, צריך לאשר אותה שוב.",
    agree: "לאשר ולהמשיך",
  },

  notifications: {
    title: "התראות",
    today: "היום",
    earlier: "קודם",
    empty:
      "אין התראות חדשות. כשמישהו יזמין, יבטל או כשהזמנה תתקרב לסוף, זה יופיע כאן.",
    unread: "חדשה",
    minutesAgo: (minutes: number) =>
      minutes < 1 ? "עכשיו" : `לפני ${minutes} דק׳`,
    noChannel:
      "כרגע ההתראות מופיעות רק כאן. כדי לקבל אותן גם כשהאפליקציה סגורה, אפשר להפעיל התראות.",
    toSettings: "להגדרות ההתראות",
  },

  logoutEverywhere: {
    button: "להתנתק מכל המכשירים",
    help: "לטלפון שאבד, או למכשיר של מישהו אחר שהחשבון מחובר בו. החשבון ינותק בכל מקום, גם כאן.",
    question: "להתנתק מכל המכשירים? צריך יהיה להתחבר שוב בכל טלפון.",
    confirm: "להתנתק מכולם",
    done: "החשבון נותק בכל המכשירים.",
  },

  // Changing the account's email (open issue 30): a code to each address, or, with no
  // access to the current one, a one-time link from the building's committee.
  emailChange: {
    label: "מייל",
    button: "החלפת כתובת המייל",
    lockedUntil: (when: string) => `הכתובת הוחלפה לאחרונה. אפשר להחליף אותה שוב ${when}.`,
    when: (day: string, time: string) => `${day} בשעה ${time}`,
    title: "החלפת כתובת המייל",
    newEmail: "הכתובת החדשה",
    currentAddress: "הכתובת הנוכחית",
    before: "לפני שמחליפים:",
    effects: [
      "ההתחברות תהיה מעכשיו עם הכתובת החדשה, והחשבון ינותק בכל המכשירים.",
      "תישלח הודעה על ההחלפה לשתי הכתובות. בהודעה לכתובת הנוכחית יהיה קישור \"זה לא אני\", שבמשך 7 ימים מאפשר לחסום את החשבון.",
      "אחרי ההחלפה אי אפשר להחליף שוב במשך 7 ימים.",
    ],
    noAccess: "אין גישה לכתובת הנוכחית? ועד הבית יכול לשלוח קישור חד-פעמי להחלפה.",
    sendCodes: "שליחת הקודים",
    codesSent: "נשלח קוד לכל אחת מהכתובות. הקודים בתוקף 10 דקות.",
    oldCode: "הקוד מהכתובת הנוכחית",
    newCode: "הקוד מהכתובת החדשה",
    submit: "להחליף את הכתובת",
    resend: "לשלוח קודים חדשים",
    resendOne: "לשלוח קוד חדש",
    wrongCodes: "אחד הקודים לא נכון, או שפג תוקפו. אפשר לנסות שוב, או לבקש קודים חדשים.",
    wrongCode: "הקוד לא נכון, או שפג תוקפו. אפשר לנסות שוב, או לבקש קוד חדש.",
    done: "כתובת המייל הוחלפה. אפשר להתחבר עם הכתובת החדשה.",
    // The page the committee's link opens: /email-change#<token>.
    linkTitle: "כתובת מייל חדשה",
    linkBody: "הקישור הזה מאפשר להחליף את כתובת המייל של החשבון, פעם אחת. אם החשבון נחסם, הקישור גם פותח אותו, ואז אפשר להשאיר את אותה כתובת.",
    linkInvalid: "הקישור כבר נוצל, בוטל או שפג תוקפו. אפשר לבקש קישור חדש מוועד הבית.",
    sendCode: "שליחת קוד לכתובת החדשה",
    codeSentTo: "נשלח קוד אל",
    code: "הקוד מהמייל",
    doneTitle: "הכתובת אושרה",
    doneBody: "אפשר להתחבר עם הכתובת שאושרה ועם אותה סיסמה. אם הסיסמה נשכחה, אפשר לאפס אותה במסך הכניסה.",
    toLogin: "למסך הכניסה",
  },

  // The "not me" link in the old address's notice after a change: /not-me#<token>.
  notMe: {
    title: "זה לא אני",
    body: "כתובת המייל של חשבון בשכנייה הוחלפה, וההודעה על כך נשלחה לכתובת הזו. אם זה לא היה ביוזמתך, אפשר לחסום את החשבון.",
    before: "מה קורה כשחוסמים:",
    effects: [
      "כל החיבורים לחשבון מתנתקים, ואף אחד לא יכול להיכנס אליו.",
      "ועד הבית ומנהל המערכת מקבלים הודעה.",
      "כדי לפתוח את החשבון, צריך לפנות לוועד. אחרי פגישה, הוועד שולח קישור להחלפת המייל, שגם פותח את החשבון.",
    ],
    button: "לחסום את החשבון",
    invalid: "הקישור כבר נוצל, או שעברו 7 ימים מההחלפה, או שהכתובת הוחלפה שוב מאז. אפשר לפנות לוועד הבית.",
    doneTitle: "החשבון נחסם",
    doneBody: "כל החיבורים נותקו, ואף אחד לא יכול להיכנס לחשבון. ועד הבית ומנהל המערכת קיבלו הודעה. כדי לפתוח את החשבון, צריך לפנות לוועד.",
    home: "לדף הפתיחה",
  },

  deleteAccount: {
    title: "החשבון",
    button: "מחיקת החשבון",
    help: "ההזמנות העתידיות, קישורי האורחים והבקשות הפתוחות יבוטלו, והחנייה תשוחרר. ההזמנות שכבר עברו נשמרות בלי שם, עד שזמן השמירה שלהן עובר.",
    question: "למחוק את החשבון? אי אפשר לבטל את זה.",
    confirm: "למחוק לצמיתות",
    done: "החשבון נמחק.",
  },

  settings: {
    title: "פרופיל והגדרות",
    theme: {
      title: "ערכת עיצוב",
      help: "הבחירה נשמרת בחשבון, ועוברת לכל טלפון שמתחברים ממנו.",
      names: {
        toy: "מכונית צעצוע",
        ticket: "כרטיס חניון",
        seventies: "שנות ה-70",
        meter: "מדחן",
      },
      chosen: (name: string) => `הערכה "${name}" נבחרה.`,
    },
    channels: "ערוצי התראה",
    channelsHelp:
      "ההתראות תמיד מופיעות בפעמון. ערוץ מחובר מביא אותן לטלפון גם כשהאפליקציה סגורה.",
    unavailable: "הערוץ הזה לא זמין כרגע.",
    push: {
      title: "התראות בטלפון",
      enable: "להפעיל התראות",
      disable: "לכבות בטלפון הזה",
      on: "פעיל בטלפון הזה",
      enabled: "ההתראות הופעלו בטלפון הזה.",
      disabled: "ההתראות כובו בטלפון הזה.",
      devices: (count: number) =>
        count === 1 ? "פעיל במכשיר אחד" : `פעיל ב-${count} מכשירים`,
      unsupported: "הדפדפן הזה לא תומך בהתראות. אפשר לחבר טלגרם במקום.",
      denied:
        "ההתראות חסומות בהגדרות הדפדפן. כדי להפעיל אותן, צריך לאשר התראות לאתר בהגדרות הטלפון.",
      failed: "לא הצלחנו להפעיל התראות. אפשר לנסות שוב.",
      installTitle: "באייפון, התראות מגיעות רק מהאפליקציה שבמסך הבית:",
      installSteps: [
        "ללחוץ על כפתור השיתוף בתחתית Safari.",
        'לבחור "הוספה למסך הבית".',
        "לפתוח את שכנייה מהאייקון החדש ולהיכנס שוב. בכניסה עם מייל, להקליד את הקוד שבמייל: הקישור נפתח ב-Safari ולא באפליקציה.",
        "להפעיל כאן התראות.",
      ],
    },
    telegram: {
      title: "טלגרם",
      connect: "לחבר לטלגרם",
      open: "לפתוח את הבוט בטלגרם",
      openHelp: 'בטלגרם צריך ללחוץ על "התחל". הקישור תקף ל-10 דקות.',
      connected: "מחובר",
      disconnect: "לנתק",
      disconnected: "הטלגרם נותק.",
    },
    // Open issue 7: every notification goes to each chosen channel.
    sendTo: "לאן לשלוח",
    sendToHelp: "כל התראה נשלחת לכל ערוץ שמסומן. אם השליחה נכשלת בכולם, היא נשלחת לערוץ השני.",
    sendToPush: "בכל טלפון שבו ההתראות הופעלו.",
    sendToTelegram: "בצ׳אט עם הבוט.",
    noneChosen: "לא נבחר ערוץ: ההתראות יופיעו רק בפעמון, והתראות חשובות יגיעו גם במייל.",
    test: "לשלוח התראת בדיקה",
    testSent: "התראת הבדיקה נשלחה.",
    testFailed: "השליחה לאחד הערוצים לא הצליחה. אפשר לנסות שוב בעוד דקה.",
    testGone: "אחד הערוצים כבר לא מחובר, ולכן הוא הוסר. אפשר לחבר אותו מחדש.",
    testNoChannel: "אין ערוץ מחובר. התראת הבדיקה מופיעה רק בפעמון.",
    optional: "התראות נוספות",
    spotBooked: "החנייה שלך הוזמנה",
    spotBookedHelp: "התראה שקטה כשמישהו מזמין את החנייה שלך.",
    spotVacated: "החנייה שלך התפנתה",
    spotVacatedHelp: 'התראה כשהמזמין מסמן "פיניתי".',
    guestVacated: "האורח פינה",
    guestVacatedHelp: 'התראה כשאורח מסמן "פיניתי" בדף שקיבל ממך.',
    saved: "נשמר.",
    requests: "בקשות חנייה",
    requestsOn: "לקבל בקשות חנייה",
    requestsOnHelp:
      "כשדייר מחפש חנייה, והחנייה שלך לא מוזמנת ולא פורסמה בזמן הזה.",
    requestHours: "השעות לקבלת בקשות",
    requestHoursHelp: "בקשה שמגיעה מחוץ לשעות האלה מחכה לתחילת השעות שלך.",
    requestHoursFrom: "משעה",
    requestHoursTo: "עד שעה",
    requestHoursSave: "לשמור שעות",
    requestHoursOrder: "שעת ההתחלה צריכה להיות לפני שעת הסיום, באותו יום.",
  },

  time: {
    today: "היום",
    tomorrow: "מחר",
    yesterday: "אתמול",
    // ISO weekdays: index 1 is Monday ... 7 is Sunday.
    weekdays: ["", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳", "א׳"],
    dayDate: (weekday: string, dayMonth: string) =>
      `יום ${weekday}, ${dayMonth}`,
    range: (day: string, from: string, to: string) => `${day}, ${from}–${to}`,
    at: (day: string, time: string) => `${day}, ${time}`,
    acrossDays: (fromDay: string, from: string, toDay: string, to: string) =>
      `${fromDay} ${from} – ${toDay} ${to}`,
    hours: (h: number) => (h === 1 ? "שעה" : h === 2 ? "שעתיים" : `${h} שעות`),
    left: (minutes: number) => {
      if (minutes < 60) return `עוד ${minutes} דק׳`;
      const h = Math.floor(minutes / 60);
      const m = minutes % 60;
      const hours = h === 1 ? "שעה" : h === 2 ? "שעתיים" : `${h} שעות`;
      return m ? `עוד ${hours} ו-${m} דק׳` : `עוד ${hours}`;
    },
  },

  place: {
    floor: (floor: string) => `קומה ${floor}`,
    entrance: (entrance: string) => `כניסה ${entrance}`,
  },

  home: {
    activeLabel: "ההזמנה הפעילה",
    yoursUntil: (time: string) => `שלך עד ${time}`,
    overstay: "הזמן נגמר",
    find: "למצוא חנייה",
    publish: "לפרסם את החנייה שלי",
    occupied: "החנייה שלי תפוסה",
    freeNow: "פנויות עכשיו:",
    freeNowLabel: (count: number) => `פנויות עכשיו: ${count} ${count === 1 ? "חנייה" : "חניות"}`,
    freeNowUnknown: "לא הצלחנו לבדוק מה פנוי עכשיו.",
    toSearch: "לחיפוש חנייה",
    spots: (count: number) => (count === 1 ? "חנייה" : "חניות"),
    more: (count: number) => (count === 1 ? "ועוד חנייה" : `ועוד ${count} חניות`),
    freeUntil: (until: string) => `פנויה עד ${until}`,
    book: "להזמין",
    bookSpot: (label: string) => `להזמין את חנייה ${label}`,
    noneFree: "אין חנייה פנויה כרגע. אפשר לשנות את השעה לשעה אחרת או לשאול את השכנים.",
    askBuilding: "לשלוח בקשה לבניין",
  },

  vacate: {
    button: "פיניתי",
    confirm: (label: string) =>
      `האם לשחרר עכשיו את חנייה ${label}? אחרי זה היא תהיה פנויה לאחרים.`,
    confirmButton: "כן, פיניתי",
    done: (label: string) => `חנייה ${label} שוחררה. תודה!`,
  },

  contact: {
    whatsapp: "WhatsApp",
    sms: "SMS",
    call: "חיוג",
    label: (how: string, name: string) => `${how} אל ${name}`,
    note: "ההודעה או השיחה יוצאות מהטלפון שלך, וייתכן חיוב לפי החבילה שלך.",
    owner: "בעל החנייה",
    booker: "המזמין",
    noName: "בלי שם",
  },

  search: {
    title: "חיפוש חנייה",
    when: "מתי",
    today: "היום",
    tomorrow: "מחר",
    date: "תאריך",
    dateField: "התאריך",
    from: "משעה",
    to: "עד שעה",
    nextDay: "למחרת",
    tooFar: (until: string) => `בבניין אפשר לבחור זמן עד ${until}.`,
    quantity: "כמה חניות",
    more: "להוסיף חנייה",
    less: "להוריד חנייה",
    full: "פנויות לכל הזמן",
    partial: "פנויות חלקית",
    freeAll: "פנויה לכל הזמן",
    freeParts: (ranges: string) => `פנויה ${ranges}`,
    useTime: "לבחור את הזמן הזה",
    chosen: "נבחרה",
    empty: "אין חניות פנויות בשעות האלה. רוצה לשאול את השכנים?",
    missing: (count: number) =>
      count === 1
        ? "חסרה חנייה אחת. לשאול את השכנים?"
        : `חסרות ${count} חניות. לשאול את השכנים?`,
    sendRequest: "לשלוח בקשה",
    book: (count: number) =>
      count === 1 ? "להזמין חנייה" : `להזמין ${count} חניות`,
    coverage: (free: string) => `פס כיסוי: ${free}`,
  },

  book: {
    title: "אישור הזמנה",
    undo: (count: number) => (count === 1 ? "לבטל את ההזמנה" : "לבטל את ההזמנות"),
    undone: (count: number) => (count === 1 ? "ההזמנה בוטלה." : "ההזמנות בוטלו."),
    addToCalendar: "הוספה ליומן",
    calendarTitle: (spot: string, forGuest: boolean) => (forGuest ? `חנייה ${spot} לאורח` : `חנייה ${spot}`),
    planAlt: (floor: string, spots: string) => `שרטוט החניון, ${floor}. מסומנות: ${spots}`,
    planAltOne: (floor: string, spot: string) => `שרטוט החניון, ${floor}. מסומנת חנייה ${spot}`,
    planNotLoaded: "השרטוט לא נטען כרגע.",
    spots: (labels: string) => `חניות: ${labels}`,
    oneSpot: (label: string) => `חנייה ${label}`,
    anySpots: (count: number) =>
      count === 1
        ? "החנייה הפנויה הראשונה"
        : `${count} החניות הפנויות הראשונות`,
    forGuest: "בשביל אורח",
    confirm: "לאשר",
    doneTitle: "ההזמנה אושרה",
    yoursUntil: (label: string, time: string) =>
      `חנייה ${label} שלך עד ${time}.`,
    partial: (booked: number, requested: number) =>
      `הוזמנו ${booked} חניות מתוך ${requested}.`,
    // The building's limit on open bookings allowed fewer than asked (CR-16).
    limited: (booked: number, requested: number) =>
      `הוזמנו ${booked} חניות מתוך ${requested}: זה המספר המרבי של הזמנות פתוחות.`,
    taken: (label: string) =>
      `חנייה ${label} הוזמנה ממש עכשיו. רעננו את הרשימה.`,
    takenMany: "החניות הוזמנו ממש עכשיו. רעננו את הרשימה.",
    done: "סיום",
  },

  history: {
    title: "ההזמנות שלי",
    running: "עכשיו",
    upcoming: "בקרוב",
    past: "קודמות",
    empty: "אין עדיין הזמנות. אפשר למצוא חנייה פנויה בחיפוש.",
    // "תודה" to the spot's owners, once per booking that started (design 11.1.5).
    thank: "תודה",
    thankLabel: (spot: string) => `תודה לבעלי חנייה ${spot}`,
    thanked: "נשלחה תודה",
    thankSent: "התודה נשלחה לבעלי החנייה.",
    status: {
      confirmed: "מאושרת",
      active: "פעילה",
      overstay: "הזמן נגמר",
      completed: "הסתיימה",
      cancelled: "בוטלה",
    },
    cancelReason: {
      booker: "בוטלה על ידי המזמין",
      owner_needs_spot: "בוטלה: החנייה נחוצה לבעל החנייה",
      maintenance: "בוטלה: תחזוקה בחניון",
      tenant_change: "בוטלה: החלפת דיירים",
      other: "בוטלה מסיבה אחרת",
    },
    guest: "לאורח",
    cancel: "לבטל",
    confirmCancel: (label: string, when: string) =>
      `לבטל את ההזמנה של חנייה ${label}, ${when}?`,
    confirmCancelButton: "כן, לבטל",
    cancelled: "ההזמנה בוטלה.",
    extend: "להאריך",
    extendTitle: (label: string) => `הארכה של חנייה ${label}`,
    extendLimit: (time: string) => `אפשר להאריך עד ${time}.`,
    extendTo: (time: string) => `עד ${time}`,
    newEnd: "שעת סיום אחרת",
    extendButton: "להאריך",
    extended: (time: string) => `ההזמנה הוארכה עד ${time}.`,
  },

  mySpot: {
    noSpot: "אין חנייה משויכת לחשבון. ועד הבית משייך חניות לדיירים.",
    inactive: "החנייה לא פעילה כרגע, ולא מופיעה בחיפוש.",
    publish: "לפרסם זמינות",
    week: "השבוע הקרוב",
    legendFree: "פנויה",
    legendBooked: "מוזמנת",
    bookings: "הזמנות על החנייה",
    noBookings: "אין הזמנות קרובות על החנייה.",
    history: "הזמנות קודמות",
    noHistory: "אין הזמנות קודמות.",
    goneBooker: "חשבון שנמחק",
    windows: "זמנים פנויים",
    noWindows: "החנייה לא פורסמה כפנויה בימים הקרובים.",
    withdraw: "להסיר",
    confirmWithdraw: (when: string) => `להסיר את הזמן הפנוי ${when}?`,
    withdrawn: "הזמן הוסר.",
    shorten: "לקצר",
    shortenTitle: "קיצור הזמן הפנוי",
    shortenHint: (when: string) => `עכשיו: ${when}. מה שמקצרים לא יהיה פנוי להזמנה.`,
    shortenStarted: "הזמן הפנוי כבר התחיל, אז אפשר להקדים רק את הסוף.",
    startDay: "יום ההתחלה",
    newStart: "מתחיל ב-",
    endDay: "יום הסוף",
    newEnd: "נגמר ב-",
    shortenOutside: "אפשר רק לקצר: השעות צריכות להיות בתוך הזמן הפנוי.",
    shortenOrder: "הסוף צריך להיות אחרי ההתחלה.",
    shortened: "הזמן הפנוי קוצר.",
    publishUndone: "הפרסום בוטל.",
    publishBooked: "כבר הוזמן חלק מהזמן, ולכן הפרסום לא בוטל. אפשר להסיר אותו ב\"החנייה שלי\".",
    rules: "זמנים קבועים",
    noRules: "אין זמנים קבועים.",
    ruleUntil: (date: string) => `עד ${date}`,
    deleteRule: "למחוק",
    confirmDeleteRule: "למחוק את הזמן הקבוע? הזמנות שכבר נעשו יישארו.",
    ruleDeleted: "הזמן הקבוע נמחק.",
    cancelBooking: "לבטל הזמנה",
    reasonTitle: (label: string) => `ביטול הזמנה על חנייה ${label}`,
    reasonHint: "ההזמנה תבוטל, והזמן הזה יוסר מהזמינות. המזמין יראה את הסיבה.",
    withdrawReasonTitle: "יש הזמנות בזמן הזה",
    withdrawReasonHint:
      "כדי להסיר את הזמן, ההזמנות בו יבוטלו. המזמינים יראו את הסיבה.",
    shortenReasonHint:
      "כדי לקצר את הזמן, ההזמנות בחלק שמקצרים יבוטלו. המזמינים יראו את הסיבה.",
    reasons: {
      owner_needs_spot: "החנייה נחוצה לי",
      maintenance: "תחזוקה בחניון",
      other: "סיבה אחרת",
    },
    reasonConfirm: "לבטל את ההזמנה",
    bookingCancelled: "ההזמנה בוטלה.",
    cancelledCount: (count: number) =>
      count === 1 ? "הזמנה אחת בוטלה." : `${count} הזמנות בוטלו.`,
  },

  publish: {
    title: "פרסום זמינות",
    spot: "החנייה",
    when: "מתי",
    tabs: { now: "עכשיו", date: "תאריך", recurring: "קבוע" },
    untilWhen: "עד מתי",
    twoHours: "שעתיים",
    until: (time: string) => `עד ${time}`,
    tomorrowAt: (time: string) => `עד מחר ${time}`,
    custom: "מותאם",
    customEnd: "עד שעה",
    date: "תאריך",
    from: "משעה",
    to: "עד שעה",
    weekdays: "ימים",
    validUntil: "עד תאריך (לא חובה)",
    validUntilHint: "בלי תאריך, הזמן הקבוע נמשך עד שמוחקים אותו.",
    pickDay: "צריך לבחור לפחות יום אחד.",
    preview: (day: string) => `ציר היום: ${day}`,
    newWindow: "הזמן החדש",
    submit: "לפרסם",
    // Design review DR-1, word for word; privacy policy section 4 has the same sentence.
    visibility:
      "דיירי הבניין רואים מתי החנייה פנויה. השם שלך לא מוצג, אבל מי שיודע שזו החנייה שלך יכול להסיק מתי הרכב לא כאן.",
    published: (label: string) => `חנייה ${label} פורסמה כפנויה.`,
    ruleAdded: "הזמן הקבוע נשמר.",
  },

  tabs: {
    soon: "המסך הזה יגיע בקרוב.",
  },

  // "My spot is taken" (design 7.8, 12.5.3).
  occupied: {
    pick: "איזו חנייה תפוסה?",
    pickHelp:
      "מי שהזמין את החנייה יקבל הודעה מיד. אם אין הזמנה, ההודעה תגיע לכל הדיירים בבניין.",
    confirm: (label: string) =>
      `לדווח שחנייה ${label} תפוסה? מי שהזמין אותה יקבל הודעה מיד. אם אין הזמנה, ההודעה תגיע לכל הדיירים בבניין.`,
    confirmButton: "כן, לדווח",
    noSpots: "אין חנייה פעילה שמשויכת לחשבון שלך.",
    title: (label: string, time: string) =>
      `חנייה ${label} תפוסה · דווח ב-${time}`,
    homeMine: (label: string) => `חנייה ${label} תפוסה`,
    homeAsked: (label: string) => `הבעלים של חנייה ${label} מחכים`,
    // To every resident once it went to the building, as its notification says.
    homeAll: (label: string) => `רכב חונה בחנייה ${label} בלי הזמנה`,
    homeOpen: "לפרטים",
    timelineLabel: "מה קרה עד עכשיו",
    reported: "הדיווח נשלח",
    sentBooker: (name: string, time: string, ended: boolean) =>
      ended
        ? `נשלח ל${name} (ההזמנה הסתיימה ב-${time})`
        : `נשלח ל${name} (ההזמנה עד ${time})`,
    answerComing: (name: string) => `${name}: מפנה תוך 5 דקות`,
    answerNotMe: (name: string) => `${name}: זה לא אני`,
    broadcastNoBooking: (count: number) =>
      `אין הזמנה פעילה לחנייה, ולכן ההודעה נשלחה לכל הדיירים בבניין (${count}).`,
    broadcastNotMe: (count: number) =>
      `ההודעה נשלחה לכל הדיירים בבניין (${count}).`,
    resolvedEvent: "סומן שהבעיה נפתרה",
    expiredEvent: "הדיווח נסגר אחרי שעתיים",
    waiting: "מחכים לתשובה. התשובות יופיעו כאן.",
    resolve: "נפתר",
    resolved: "מעולה. הדיווח נסגר.",
    alternative: "למצוא לי חנייה חלופית",
    closedResolved: "הדיווח נסגר: הבעיה נפתרה.",
    closedExpired: "הדיווח נסגר.",
    askBookerTitle: (label: string) => `חנייה ${label} תפוסה`,
    // The browser tab's and screen reader's name of the report screen.
    pageTitle: "דיווח על חנייה תפוסה",
    askBooker: (label: string) =>
      `הבעלים של חנייה ${label} הגיעו ומחכים. אם הרכב שלך שם, אפשר לפנות?`,
    askResidentTitle: (label: string) => `מישהו חונה בחנייה ${label}?`,
    askResident: (label: string) =>
      `הבעלים של חנייה ${label} הגיעו והחנייה תפוסה. אם הרכב שלך שם, אפשר לפנות?`,
    coming: "מפנה תוך 5 דקות",
    notMe: "זה לא אני",
    answeredComing: "תודה! הבעלים של החנייה קיבלו הודעה שהרכב מתפנה.",
    answeredNotMe: "תודה על התשובה.",
    closed: "הדיווח הזה כבר נסגר. תודה!",
  },

  // Building requests (module 8, design 7.9; screens 5, 12 and 24).
  requests: {
    title: "בקשות מהבניין",
    toSearch: "לחיפוש החניות הפנויות",
    fromBuilding: "בקשה מהבניין",
    // The request page's tab title: the requester and the owners both open it.
    pageTitle: "בקשת חנייה",
    // The requester's own request: what was asked, with no "אשמח" and no name of their own.
    myRequest: "הבקשה שלי",
    myAsk: (quantity: number) => (quantity === 1 ? "חנייה אחת" : `${quantity} חניות`),
    // Home's card: its heading, then the position as a word and the total as a digit,
    // as in the home mockup.
    cardLabel: (heading: string, position: string, total: number) =>
      `${heading}, ${position} מתוך ${total}`,
    // Home's card on the resident's own request (decision 32).
    openMine: "לפרטים ולביטול",
    more: (count: number) =>
      count === 1 ? "ועוד בקשה" : `ועוד ${count} בקשות`,
    ask: (quantity: number, name: string) =>
      quantity === 1
        ? `אשמח למצוא חנייה - ${name}`
        : `אשמח למצוא ${quantity} חניות - ${name}`,
    offer: "החנייה שלי פנויה",
    next: "לבקשה הבאה",
    offerTitle: "החנייה שלך פנויה?",
    offerQuestion: (label: string, when: string, name: string) =>
      `לפרסם את חנייה ${label} ל${when} ולהזמין אותה מיד עבור ${name}?`,
    offerConfirm: "כן, החנייה פנויה",
    pickSpot: "איזו חנייה פנויה?",
    pickSpotHelp: (when: string, name: string) =>
      `החנייה תפורסם ל${when} ותוזמן מיד עבור ${name}.`,
    offered: (label: string, name: string) =>
      `תודה! חנייה ${label} הוזמנה עבור ${name}.`,
    offeredBefore: "תודה! החנייה שלך כבר הוזמנה בשביל הבקשה הזו.",
    sorted: "כבר הסתדר, תודה!",
    noSpot: "החנייה שלך כבר לא פנויה בזמן הזה.",
    note: (text: string) => `"${text}"`,
    mutedToday: "לא לקבל בקשות היום",
    mutedTodayHelp: "ההשתקה נגמרת בחצות. בקשות חדשות יחכו למחר.",
    incoming: "בקשות שהגיעו אליך",
    incomingEmpty: "אין כרגע בקשות שאפשר לעזור בהן.",
    mine: "הבקשות שלי",
    noneMine:
      "אין בקשות פתוחות. כשאין חנייה פנויה בחיפוש, אפשר לשאול את השכנים.",
    newRequest: "בקשה חדשה",
    newTitle: "מי פנוי?",
    // The heading names the building, as its admin named it (screen 12).
    newHeading: (building: string) => `מי פנוי ב${building}?`,
    newHelp:
      "הבקשה תגיע לבעלי חניות שפנויות בזמן הרצוי, במהלך השעות המאושרות לקבלת הודעות.",
    noteField: "הערה (לא חובה)",
    noteHint: "עד 140 תווים",
    forGuests: "בשביל אורחים",
    send: "לשלוח בקשה",
    freeNow: (free: number) =>
      free === 1
        ? "יש חנייה אחת פנויה בזמן הזה."
        : `יש ${free} חניות פנויות בזמן הזה.`,
    bookInstead: "אפשר להזמין אותן מיד, בלי לחכות לשכנים.",
    bookAndAsk: "להזמין אותן מיד, ולבקש מהשכנים רק את החסר.",
    bookOnly: (count: number) =>
      count === 1 ? "להזמין את החנייה" : `להזמין ${count} חניות`,
    bookThenAsk: (missing: number) =>
      missing === 1 ? "להזמין ולבקש עוד חנייה" : `להזמין ולבקש עוד ${missing}`,
    back: "חזרה",
    booked: (count: number) =>
      count === 1 ? "החנייה הוזמנה." : `הוזמנו ${count} חניות.`,
    sent: "הבקשה נשלחה.",
    // The request was capped at the building's limit on open bookings (CR-16).
    sentCapped: (count: number) =>
      count === 1
        ? "הבקשה נשלחה, לחנייה אחת בלבד: זה המספר המרבי של הזמנות פתוחות."
        : `הבקשה נשלחה, ל-${count} חניות בלבד: זה המספר המרבי של הזמנות פתוחות.`,
    // Spots are counted in the feminine: "אחת מתוך שתיים".
    countWords: [
      "אחת",
      "שתיים",
      "שלוש",
      "ארבע",
      "חמש",
      "שש",
      "שבע",
      "שמונה",
      "תשע",
      "עשר",
    ],
    progress: (found: string, quantity: string) => `${found} מתוך ${quantity}`,
    noneYet: "עוד לא נמצאה חנייה",
    progressLabel: "כמה נמצאו",
    sentTo: (count: number) =>
      count === 0
        ? "כרגע אין בעלי חנייה שאפשר לשאול. אם חנייה תתפרסם בזמן הזה, תגיע התראה."
        : count === 1
          ? "הבקשה נשלחה לבעל חנייה אחד."
          : `הבקשה נשלחה ל-${count} בעלי חניות.`,
    waiting: "התשובות יופיעו כאן.",
    found: "החניות שנמצאו",
    published: "נמצאה חנייה",
    publishedHelp:
      "החניות האלה פורסמו כפנויות לכל הזמן. אפשר להזמין אותן עכשיו.",
    bookPublished: "להזמין",
    cancel: "לבטל את הבקשה",
    cancelQuestion: "לבטל את הבקשה? החניות שכבר נמצאו נשארות שלך.",
    cancelConfirm: "כן, לבטל את הבקשה",
    cancelled: "הבקשה בוטלה.",
    closed: {
      filled: "נמצאו כל החניות. תודה לשכנים!",
      partial: "הבקשה נסגרה. חלק מהחניות נמצאו.",
      expired: "הבקשה נסגרה, ולא נמצאה חנייה.",
      cancelled: "הבקשה בוטלה.",
    },
    toHistory: "להזמנות שלי",
  },

  guests: {
    // The booker's side: the share sheet (screen 19) and history.
    share: "לשתף עם האורח",
    shareTitle: "שיתוף עם אורח",
    shareHelp:
      "הקישור פותח דף בלי התחברות: השרטוט, השעות והוראות ההגעה. ההודעה יוצאת מהטלפון שלך.",
    message: "ההודעה",
    shareButton: "לשתף",
    copyLink: "להעתיק קישור",
    copied: "הקישור הועתק.",
    shareFailed: "לא הצלחנו לשתף או להעתיק. אפשר לסמן את הקישור ולהעתיק ידנית.",
    makeLink: "ליצור קישור",
    replaceHelp:
      "כבר נוצר קישור להזמנה הזו, אבל לא בטלפון הזה. קישור חדש יחליף אותו, והקישור הקודם יפסיק לעבוד.",
    newLink: "ליצור קישור חדש",
    revoke: "לבטל את הקישור",
    revokeQuestion:
      "לבטל את הקישור? מי שקיבל אותו לא יוכל לפתוח אותו יותר. ההזמנה עצמה נשארת.",
    revokeConfirm: "כן, לבטל את הקישור",
    revoked: "הקישור בוטל.",
    claimedAt: (time: string) => `האורח סימן "חניתי כאן" ב-${time}`,
    oneSpot: (number: string) => `חנייה ${number}`,
    manySpots: (numbers: string) => `חניות ${numbers}`,
    invite: (spots: string, when: string, url: string) =>
      `שמרתי לך את ${spots}, ${when}. השרטוט והוראות ההגעה כאן:\n${url}`,
    reminder: (spots: string, end: string, url: string) =>
      `תזכורת: צריך לפנות את ${spots} עד ${end}. אחרי היציאה, אפשר לסמן "פיניתי" בדף:\n${url}`,
    reminderNoLink: (spots: string, end: string) =>
      `תזכורת: צריך לפנות את ${spots} עד ${end}. תודה!`,
    remindTitle: "תזכורת לאורח",
    remindButton: "לשלוח תזכורת",
    remindNoLinkHelp: "הקישור נוצר בטלפון אחר, ולכן התזכורת יוצאת בלי קישור.",

    // The guest page (screen 20).
    titleOne: "החנייה שלך מחכה",
    titleMany: "החניות שלכם מחכות",
    invalid: "הקישור כבר לא בתוקף",
    invalidHelp: "אם צריך, אפשר לבקש קישור חדש ממי ששלח אותו.",
    released: "החנייה שוחררה. תודה ונסיעה טובה!",
    // Every spot is taken, from another browser: the page shows nothing more (DR-17).
    inUse: "החנייה כבר בשימוש",
    inUseHelp: 'מי שחנה כאן ממשיך מהדפדפן שבו סימן "חניתי כאן".',
    plan: "שרטוט החניון",
    planOf: (floor: string) => `שרטוט החניון, ${floor}`,
    noPlanImage: "השרטוט לא נטען כרגע. הוא יופיע ברענון הבא.",
    spotLine: (number: string, place: string, state: string) =>
      [`חנייה ${number}`, place, state].filter(Boolean).join(" · "),
    freeForYou: "פנויה לכם",
    taken: "נתפסה",
    mine: (time: string) => `נתפסה ב-${time}`,
    park: "חניתי כאן",
    parkQuestion: (number: string) =>
      `לסמן "חניתי כאן" בחנייה ${number}? מי ששלח את הקישור יקבל עדכון.`,
    parkConfirm: "כן, חניתי כאן",
    parked: (number: string) =>
      `חנייה ${number} סומנה. אחרי היציאה, צריך לסמן כאן "פיניתי".`,
    alreadyClaimed: (number: string) => `חנייה ${number} כבר סומנה`,
    vacateQuestion: (number: string) =>
      `לשחרר עכשיו את חנייה ${number}? אחרי זה היא תהיה פנויה לאחרים.`,
    notStarted: 'אפשר לסמן "פיניתי" מתחילת ההזמנה.',
    // Inside the spot card, by the buttons it turns off (CR-29).
    offline: "אין חיבור. הכפתור יחזור לפעול כשהחיבור יחזור.",
    startsIn: (left: string) => `${left} להתחלה`,
    bookedBy: (name: string) => `הוזמנה על ידי ${name}`,
    instructions: "הוראות הגעה",
    waze: "וויז",
    maps: "מפות גוגל",
    navigate: (app: string) => `ניווט ב${app}`,
    leaveBy: (time: string) => `נא לפנות עד ${time}.`,
    askBooker: (name: string) => `שאלות? אפשר לפנות ל${name}`,
  },

  // Error codes from the server that a screen shows as they are. Codes not
  // listed here get the generic message.
  errors: {
    // Shown only for a moment: the app then reads /api/me again and opens the right screen (CR-8).
    NOT_ACTIVE_MEMBER: "החשבון לא פעיל בבניין כרגע.",
    COMMON_PASSWORD: "זו סיסמה נפוצה שקל לנחש. כדאי לבחור אחרת, למשל כמה מילים יחד.",
    NO_BUILDING: "החשבון לא משויך לבניין.",
    ADULT_REQUIRED: "המערכת מיועדת לבני 18 ומעלה.",
    CONSENT_REQUIRED: "מדיניות הפרטיות עודכנה. צריך לקרוא ולאשר אותה כדי להמשיך.",
    PRIVACY_CHANGED: "מדיניות הפרטיות עודכנה בינתיים. צריך לטעון את הדף מחדש ולקרוא אותה.",
    BUILDING_REQUIRED: "צריך לבחור בניין.",
    UNAUTHENTICATED: "צריך להתחבר מחדש.",
    SESSION_EXPIRED: "עברו 30 יום מההתחברות, וצריך להתחבר שוב.",
    FORBIDDEN: "אין הרשאה לפעולה הזו.",
    MFA_REQUIRED: "הפעולה הזו דורשת אימות דו-שלבי.",
    RESET_LINK_REQUIRED:
      "הקישור לאיפוס הסיסמה כבר נוצל או שפג תוקפו. אפשר לבקש קישור חדש במסך הכניסה.",
    SYSTEM_ADMIN_ACCOUNT:
      "את החשבון של מנהל המערכת אפשר למחוק רק אחרי שמעבירים את ההרשאה.",
    MFA_INVALID_CODE: "הקוד לא נכון. אפשר לנסות שוב.",
    MFA_STALE: "עברו שעתיים מהקוד האחרון. כדי להמשיך בניהול צריך קוד חדש מאפליקציית האימות.",
    MFA_FRESH_REQUIRED: "לפעולה הזו צריך קוד חדש מאפליקציית האימות.",
    INVALID_EMAIL: "כתובת המייל לא תקינה.",
    SAME_EMAIL: "זו כבר כתובת המייל של החשבון.",
    EMAIL_TAKEN: "לכתובת הזו כבר יש חשבון אחר בשכנייה.",
    EMAIL_CHANGE_LOCKED: "כתובת המייל הוחלפה בשבוע האחרון. אפשר להחליף אותה שוב 7 ימים אחרי ההחלפה.",
    EMAIL_LINK_NOT_ALLOWED: "את הקישור להחלפת המייל של מנהל אפשר לקבל רק ממנהל המערכת.",
    ACCOUNT_BLOCKED: "החשבון חסום, כי אחרי החלפת המייל דווח מהכתובת הקודמת \"זה לא אני\". כדי לפתוח אותו, צריך לפנות לוועד.",
    INVALID_LINK: "הקישור או הקוד לא תקפים, או שפג תוקפם.",
    VALIDATION_ERROR: "חלק מהפרטים חסרים או לא תקינים.",
    SPOT_NOT_FOUND: "החנייה לא נמצאה.",
    SPOT_NUMBER_TAKEN: "כבר יש בבניין חנייה עם המספר הזה.",
    MEMBER_NOT_FOUND: "החשבון לא נמצא בבניין.",
    CANNOT_CHANGE_SELF: "אי אפשר לשנות את הסטטוס של החשבון שלך.",
    INVALID_STATUS_CHANGE: "אי אפשר לבצע את הפעולה הזו במצב הנוכחי.",
    REPLACE_NEEDS_SPOT: "בהזמנה של דייר מחליף צריך לבחור לפחות חנייה אחת.",
    INVITE_TOO_MANY_SPOTS: "בהזמנה יש יותר חניות ממה שהגדרות הבניין מאפשרות.",
    SPOT_HELD_BY_ADMIN:
      "החנייה משויכת למנהל של הבניין. רק מנהל המערכת יכול להחליף מנהל.",
    LAST_ADMIN:
      "אי אפשר להחליף את המנהל האחרון של הבניין. קודם צריך למנות מנהל נוסף.",
    SETTING_LOCKED: "ההגדרה הזו נקבעה לכל הבניינים, ואי אפשר לשנות אותה כאן.",
    IMAGE_INVALID: "צריך לבחור תמונה מסוג PNG‏, JPEG או WebP.",
    IMAGE_TOO_LARGE: "התמונה גדולה מדי. הגודל המרבי הוא 4MB.",
    MAP_NOT_FOUND: "השרטוט לא נמצא.",
    BUILDING_NOT_FOUND: "הבניין לא נמצא.",
    ACCOUNT_NOT_FOUND: "אין חשבון עם המייל הזה. צריך להירשם קודם.",
    ACCOUNT_EXISTS: "למייל הזה כבר יש חשבון. אפשר להיכנס, ולבקש להצטרף מתוך האפליקציה.",
    SERVICE_UNAVAILABLE: "השירות לא זמין כרגע. אפשר לנסות שוב בעוד כמה דקות.",
    MAINTENANCE: "המערכת בעדכון. אפשר לנסות שוב בעוד כמה דקות.",
    TRY_AGAIN: "מישהו אחר שינה את אותם הפרטים באותו רגע. אפשר לנסות שוב.",
    NOT_YOUR_SPOT: "החנייה הזו לא משויכת לחשבון שלך.",
    SPOT_INACTIVE: "החנייה הזו לא פעילה כרגע.",
    SPOT_HAS_BOOKINGS: "יש על החנייה הזמנות שעוד לא התחילו. כדי להשבית אותה צריך לאשר את הביטול שלהן.",
    INVALID_RANGE: "שעת הסיום צריכה להיות אחרי שעת ההתחלה.",
    IN_THE_PAST: "הזמן שנבחר כבר עבר.",
    WINDOW_TOO_SHORT: "זמן פנוי צריך להיות באורך 30 דקות לפחות.",
    TOO_FAR_AHEAD: "אי אפשר לבחור זמן רחוק כל כך קדימה.",
    BOOKING_TOO_LONG: "הזמן שנבחר ארוך מהמרבי שמותר בבניין.",
    HAS_BOOKINGS: "יש הזמנה בחלק מהזמן הזה. כדי לבטל אותה, צריך לבחור סיבה.",
    RULE_NOT_FOUND: "התבנית לא נמצאה.",
    SPOT_TAKEN: "החנייה כבר לא פנויה בזמן הזה.",
    OUTSIDE_AVAILABILITY: "החנייה לא פורסמה כפנויה בזמן הזה.",
    BOOKING_NOT_FOUND: "ההזמנה לא נמצאה.",
    NOT_YOUR_BOOKING: "את זה אפשר לעשות רק מהחשבון שהזמין.",
    BOOKING_CLOSED: "ההזמנה כבר הסתיימה או בוטלה.",
    BOOKING_STARTED: "ההזמנה כבר התחילה, ולכן אי אפשר לבטל אותה.",
    NOT_STARTED: "ההזמנה עוד לא התחילה. אפשר לבטל אותה.",
    CANT_THANK: "אפשר להודות רק על הזמנה שהתחילה ולא בוטלה.",
    REASON_REQUIRED: "צריך לבחור סיבה לביטול.",
    LIMIT_REACHED: "אי אפשר להוסיף עוד: הגעת למספר המרבי.",
    CHANNEL_UNAVAILABLE: "הערוץ הזה לא זמין כרגע.",
    TOO_MANY_REPORTS: "אפשר לדווח עד 5 פעמים בשעה. אפשר לנסות שוב מאוחר יותר.",
    REPORT_NOT_FOUND: "הדיווח לא נמצא.",
    REPORT_CLOSED: "הדיווח הזה כבר נסגר.",
    TOO_MANY_REQUESTS: "אפשר לפתוח עד 5 בקשות בו-זמנית.",
    REQUEST_NOT_FOUND: "הבקשה לא נמצאה.",
    REQUEST_CLOSED: "כבר הסתדר, תודה!",
    REQUEST_STARTED:
      "בקשה צריכה להתחיל בעתיד. לחנייה עכשיו אפשר לחפש חניות פנויות.",
    SPOTS_AVAILABLE: "יש חניות פנויות בזמן הזה. אפשר להזמין אותן מיד.",
    SPOT_REQUIRED: "צריך לבחור חנייה.",
    PASS_INVALID:
      "הקישור הזה כבר לא בתוקף. אם צריך, אפשר לבקש קישור חדש ממי ששלח אותו.",
    PASS_NOT_FOUND: "הקישור לא נמצא.",
    ALREADY_CLAIMED: "החנייה הזו כבר סומנה. אפשר לבחור חנייה אחרת מהרשימה.",
    NOT_YOUR_CLAIM:
      'רק הדפדפן שסימן "חניתי כאן" יכול לסמן "פיניתי". מי ששלח את הקישור יכול לשחרר את החנייה.',
    GUEST_NOT_STARTED: 'אפשר לסמן "פיניתי" רק מתחילת ההזמנה.',
    TOO_MANY_MESSAGES:
      "אפשר לשלוח ביממה עד 3 הודעות לכל הבניין, ועד 10 הודעות לאותו דייר.",
  },

  mfa: {
    title: "אימות דו-שלבי",
    why: "המסכים האלה דורשים אימות דו-שלבי, כדי להגן על הפרטים של הדיירים.",
    whyAdmin: "חשבון מנהל דורש אימות דו-שלבי בכל כניסה, כדי להגן על הפרטים של הדיירים.",
    start: "להפעיל אימות דו-שלבי",
    scan: "יש לסרוק את הקוד באפליקציית אימות, למשל Google Authenticator, ולהקליד את הקוד בן 6 הספרות שמופיע בה.",
    qrAlt: "קוד QR להוספת החשבון לאפליקציית האימות",
    secret: "אי אפשר לסרוק? אפשר להקליד באפליקציה את המפתח:",
    verifyHint: "הקוד בן 6 ספרות, מאפליקציית האימות בטלפון.",
    verify: "אימות",
    relogin:
      "כבר מוגדר אימות דו-שלבי בחשבון. צריך לצאת מהחשבון ולהיכנס שוב, עם הקוד.",
    // Open issue 21: an admin's code counts for 2 hours, and three actions need one from
    // the last 5 minutes.
    whyStale: "עברו שעתיים מהקוד האחרון. כדי להמשיך בניהול צריך קוד חדש מאפליקציית האימות.",
    fresh: {
      title: "קוד לאישור הפעולה",
      text: "לפעולה הזו צריך קוד חדש מאפליקציית האימות.",
      confirm: "לאשר ולהמשיך",
    },
  },

  admin: {
    title: "ניהול הבניין",
    backToApp: "חזרה לאפליקציה",
    leave: "לצאת בלי לשמור",
    notAdmin: "המסך הזה מיועד לוועד הבית.",
    nav: {
      label: "ניווט בניהול הבניין",
      dashboard: "סקירה",
      members: "דיירים",
      spots: "חניות",
      maps: "שרטוט",
      messages: "הודעה",
      settings: "הגדרות",
    },
    dashboard: {
      pending: "בהמתנה לאישור",
      activeMembers: "דיירים פעילים",
      activeSpots: "חניות פעילות",
      bookedToday: "הזמנות היום",
      openRequests: "בקשות פתוחות",
      overstays: "חריגות זמן",
      reviewPending: "לאשר הרשמות",
      inviteResident: "להזמין דייר",
    },
    members: {
      title: "דיירים",
      invite: "להזמין דייר",
      empty: "אין עדיין דיירים בבניין. אפשר להזמין מכאן.",
      status: {
        pending: "בהמתנה לאישור",
        active: "גישה פעילה",
        suspended: "גישה מושעית",
        left: "לא בבניין",
      },
      filter: "סינון לפי מצב",
      filterOption: (status: "all" | "pending" | "active" | "suspended" | "left", count: number) =>
        `${status === "all" ? "הכול" : he.admin.members.status[status]} (${count})`,
      noneInFilter: "אין דיירים במצב הזה.",
      admin: "ועד הבית",
      adminNote: "שינויים בחברי ועד הבית נעשים דרך מנהל המערכת.",
      blocked: "החשבון חסום: אחרי החלפת המייל דווח מהכתובת הקודמת \"זה לא אני\". אחרי פגישה עם הדייר, קישור להחלפת מייל פותח את החשבון.",
      noName: "בלי שם",
      noSpots: "בלי חנייה",
      call: (name: string) => `חיוג אל ${name}`,
      actions: {
        approve: "לאשר",
        reject: "לדחות",
        suspend: "להשעות",
        left: "להסיר מהבניין",
        make_admin: "לצרף לוועד הבית",
      },
      confirm: {
        reject: (name: string) => `לדחות את ההרשמה של ${name}?`,
        suspend: (name: string) =>
          `להשעות את הגישה של ${name}? אפשר לאשר שוב בהמשך.`,
        left: (name: string) =>
          `להסיר את ${name} מהבניין? ההזמנות העתידיות יבוטלו.`,
        make_admin: (name: string) =>
          `לצרף את ${name} לוועד הבית? זה נותן גישה לכל פרטי הדיירים.`,
      },
      done: {
        approve: "ההרשמה אושרה.",
        reject: "ההרשמה נדחתה.",
        suspend: "הגישה הושעתה.",
        left: "החשבון הוסר מהבניין.",
        make_admin: "הצירוף לוועד הבית בוצע.",
      },
      // A one-time link for a resident who lost access to their email (open issue 30).
      emailLink: {
        button: "קישור להחלפת מייל",
        question: (name: string) =>
          `ליצור ל${name} קישור חד-פעמי להחלפת כתובת המייל? מי שמקבל את הקישור יכול לקחת את החשבון, ולכן שולחים אותו רק אחרי שמוודאים שזה באמת הדייר, למשל פנים אל פנים או בשיחה. קישור קודם יבוטל.`,
        create: "ליצור קישור",
        title: "הקישור מוכן",
        once: (until: string) => `הקישור מוצג רק עכשיו, ותקף לשימוש אחד עד ${until}.`,
        message: (link: string) => `קישור להחלפת כתובת המייל בשכנייה. הוא תקף לשימוש אחד:\n${link}`,
        finished: "סיימתי",
      },
    },
    invite: {
      title: "הזמנת דייר",
      kind: "מי מצטרף",
      kindAdd: "דייר נוסף",
      kindAddHint: "למשל בן או בת משפחה. הדיירים הנוכחיים של החניות נשארים.",
      kindReplace: "דייר מחליף",
      kindReplaceHint:
        "שוכר או קונה חדש. הדיירים הנוכחיים של החניות שנבחרו יוסרו מהן. דייר שנשארת לו חנייה אחרת נשאר בבניין, ומקבל הודעה.",
      spots: "החניות בהזמנה",
      spotsHint: "אפשר לבחור כמה חניות, או אף אחת.",
      replaceSpotsHint: "בחירת חנייה מסמנת גם את שאר החניות של הדייר שלה. חנייה שנשארת אצל הדייר הנוכחי? מבטלים את הסימון שלה.",
      noSpots: "אין עדיין חניות ברשימה.",
      // The building's "spots in one invite" setting (the owner, 2026-12-14).
      spotsLimit: (max: number) => (max === 1 ? "עד חנייה אחת בהזמנה." : `עד ${max} חניות בהזמנה.`),
      spotsTooMany: (max: number) =>
        `אפשר לבחור ${max === 1 ? "חנייה אחת" : `עד ${max} חניות`} בהזמנה אחת. את המספר משנים בהגדרות הבניין.`,
      email: "מייל (לא חובה)",
      emailHint: "אם ממלאים, הקישור נשלח במייל. הכתובת לא נשמרת.",
      create: "שליחת ההזמנה",
      linkTitle: "הקישור מוכן",
      linkOnce: "הקישור מוצג רק עכשיו, ותקף לשבוע ולשימוש אחד.",
      emailed: "הקישור נשלח במייל.",
      notEmailed: "המייל לא נשלח. אפשר לשתף את הקישור בדרך אחרת.",
      whatsapp: "לשלוח ב-WhatsApp",
      share: "לשתף",
      copy: "להעתיק",
      copied: "הקישור הועתק.",
      another: "הזמנה נוספת",
      finished: "סיימתי",
      leaveQuestion: "הקישור לא יוצג שוב, ועוד לא נשלח. לעזוב בלי לשלוח אותו?",
      leaveClose: "לסגור בכל זאת",
      stay: "לחזור לקישור",
      message: (building: string, link: string) =>
        `הזמנה להצטרף למערכת החניות של ${building}. הקישור תקף לשבוע: ${link}`,
    },
    spots: {
      title: "חניות",
      add: "להוסיף חנייה",
      import: "ייבוא מרשימה",
      residentsFailed: "פרטי החנייה נשמרו, אבל הדיירים לא שויכו.",
      empty: "אין עדיין חניות. אפשר להוסיף אחת אחת, או לייבא רשימה.",
      inactive: "לא פעילה",
      floor: (floor: string) => `קומה ${floor}`,
      entrance: (entrance: string) => `כניסה ${entrance}`,
      noResidents: "בלי דיירים",
      // One spot's bookings on one day, to cancel one (open issue 22).
      bookings: "הזמנות",
      bookingsOf: (label: string) => `הזמנות של חנייה ${label}`,
      bookingsTitle: (label: string) => `הזמנות של חנייה ${label}`,
      bookingsHint:
        "ההזמנות שעוד לא הסתיימו, יום אחד בכל פעם. אין כאן שמות, וכל צפייה נרשמת ביומן הפעולות.",
      bookingsDay: "יום",
      bookingsEmpty: "אין ביום הזה הזמנות שעוד לא הסתיימו.",
      started: "כבר התחילה",
      cancel: "ביטול",
      cancelTitle: (when: string) => `לבטל את ההזמנה של ${when}?`,
      cancelHint:
        "צריך לבחור סיבה. המזמין ובעלי החנייה יקבלו הודעה, והביטול נרשם ביומן הפעולות.",
      cancelled: "ההזמנה בוטלה, ונשלחה הודעה.",
      // The booker sees the reason, as with the owner's (he.history.cancelReason).
      reasons: {
        owner_needs_spot: "החנייה נחוצה לבעל החנייה",
        maintenance: "תחזוקה בחניון",
        other: "סיבה אחרת",
      },
      editTitle: (label: string) => `עריכת חנייה ${label}`,
      newTitle: "חנייה חדשה",
      number: "מספר החנייה",
      floorField: "קומה (לא חובה)",
      entranceField: "כניסה (לא חובה)",
      entranceHint: 'למשל "צפונית" או "רחוב הגפן". מוצג ליד הקומה.',
      notes: "הערות (לא חובה)",
      notesHint: 'למשל "עמוד בצד ימין". כל הדיירים רואים.',
      active: "החנייה פעילה",
      activeHint: "חנייה לא פעילה לא מופיעה בחיפוש ובהרשמה. הדיירים שלה מקבלים הודעה כשמשביתים אותה.",
      // Turning a spot off cancels its bookings that haven't started (CR-17).
      // count is null when the server refused because bookings were added meanwhile.
      deactivateWarning: (count: number | null) =>
        (count === 1
          ? "יש על החנייה הזמנה אחת שעוד לא התחילה. השבתה תבטל אותה ותשלח על כך הודעה."
          : count === null
            ? "נוספו לחנייה הזמנות שעוד לא התחילו. השבתה תבטל אותן ותשלח על כך הודעה."
            : `יש על החנייה ${count} הזמנות שעוד לא התחילו. השבתה תבטל אותן ותשלח על כך הודעה.`) +
        " הזמנה שכבר התחילה תסתיים כרגיל.",
      deactivateAndCancel: "להשבית ולבטל את ההזמנות",
      residents: "הדיירים של החנייה",
      residentsHint: "אפשר לבחור כמה דיירים. בעלי החנייה הם מי שמופיע כאן.",
      noMembers: "אין עדיין דיירים פעילים.",
      saved: "החנייה נשמרה.",
      created: "החנייה נוספה.",
    },
    import: {
      title: "ייבוא חניות",
      hint: "שורה לכל חנייה: מספר, קומה, כניסה, הערות. רק המספר חובה. אפשר להדביק מגיליון.",
      field: "הרשימה",
      placeholder: "1, -1, צפונית\n2, -1\n3, -2",
      check: "לבדוק",
      apply: "לייבא",
      summary: (created: number, updated: number, unchanged: number) =>
        `${created} חדשות, ${updated} מתעדכנות, ${unchanged} בלי שינוי.`,
      applied: (created: number, updated: number) =>
        `הייבוא הסתיים: ${created} נוספו, ${updated} עודכנו.`,
      problemsTitle: "צריך לתקן לפני הייבוא:",
      line: (line: number) => `שורה ${line}`,
      problems: {
        no_number: "חסר מספר חנייה",
        too_long: "ערך ארוך מדי",
        duplicate: "המספר מופיע פעמיים",
        too_many_columns: "יותר מ-4 עמודות",
        too_many_rows: "יותר מדי שורות",
      },
    },
    maps: {
      title: "שרטוט החניון",
      intro:
        "תמונה לכל קומה, ועליה מסמנים את החניות. הדיירים יראו את החנייה על השרטוט.",
      floor: "קומה",
      floorHint: "כמו בשדה הקומה של החניות, למשל -1.",
      upload: "להעלות תמונה",
      replace: "להחליף תמונה",
      uploading: "מעלים...",
      uploaded: "התמונה נשמרה.",
      empty: "אין עדיין שרטוטים.",
      noImage: "התמונה לא נטענה. אפשר לרענן את המסך.",
      tooSmall: "התמונה קטנה מדי. צריך לפחות 100 פיקסלים בכל צד.",
      unreadable: "לא הצלחנו לקרוא את התמונה. אפשר לנסות קובץ אחר.",
      mark: "סימון חניות",
      markHint:
        "לבחור חנייה, ואז לגרור מלבן על השרטוט, או להקיש על שתי פינות מנוגדות. במקלדת: החצים מזיזים את הסימון, ו-Alt עם החצים משנה את גודלו.",
      pickSpot: "החנייה לסימון",
      pickFirst: "קודם לבחור למעלה את החנייה לסימון, ואז לסמן אותה על השרטוט.",
      noSpots: "אין עדיין חניות לסימון. מוסיפים אותן במסך החניות.",
      clear: "למחוק את הסימון",
      saveMarks: "לשמור סימונים",
      marksSaved: "הסימונים נשמרו.",
      unsaved: "יש שינויים שלא נשמרו.",
      leaveQuestion: "יש סימונים שלא נשמרו. לצאת בלי לשמור?",
      overlay: (spot: string) =>
        `השרטוט, סימון ${spot}. החצים מזיזים את הסימון, Shift עם החצים מזיז יותר, ו-Alt עם החצים משנה את הגודל.`,
      overlayIdle: "השרטוט. קודם לבחור חנייה לסימון.",
      markAt: (spot: string, left: number, top: number, width: number, height: number) =>
        `${spot}: ${left}% משמאל, ${top}% מלמעלה, ${width}% על ${height}%.`,
      delete: "למחוק את השרטוט",
      confirmDelete: (floor: string) =>
        `למחוק את השרטוט של קומה ${floor}? הסימונים שלו יימחקו.`,
      deleted: "השרטוט נמחק.",
      marked: (count: number, total: number) =>
        `${count} מתוך ${total} חניות מסומנות`,
    },
    // The building's name (2026-12-11): asked on the first visit, renamed in the settings.
    name: {
      title: "איך קוראים לבניין?",
      intro:
        "השם מופיע במיילים לדיירים, במסך ההצטרפות ובדף האורח, אחרי \"השכנייה של\". למשל: \"השכנייה של הרצל 12\". אפשר לשנות אותו אחר כך בהגדרות.",
      label: "שם הבניין",
      hint: "בין 2 ל-60 תווים. השם מופיע במיילים לדיירים ובדף האורח.",
      invalid: "השם צריך להיות בין 2 ל-60 תווים, בלי ירידת שורה.",
      start: "שמירה והמשך",
      save: "שמירת השם",
      saved: "השם נשמר.",
    },
    settings: {
      title: "הגדרות הבניין",
      building: "הבניין",
      joinCode: "קוד הבניין",
      joinCodeHint: "דיירים נרשמים עם הקוד הזה. אחרי ההרשמה צריך לאשר אותם.",
      rotate: "ליצור קוד חדש",
      confirmRotate: "ליצור קוד חדש? הקוד הישן יפסיק לעבוד מיד.",
      rotated: "נוצר קוד חדש.",
      locked: "נקבע לכל הבניינים",
      default: (value: string) => `ברירת המחדל: ${value}`,
      defaultAndRange: (value: string, min: number, max: number) =>
        `ברירת המחדל: ${value}. אפשר מ-${min} עד ${max}.`,
      minutes: (value: number) => (value === 0 ? "בלי" : `${value} דקות`),
      saved: "ההגדרות נשמרו.",
      groups: {
        bookings: "הזמנות",
        requests: "בקשות חניות",
        invites: "הזמנת דיירים",
        guests: "אורחים",
        retention: "כמה זמן שומרים מידע",
      },
      fields: {
        max_booking_minutes: "אורך הזמנה מרבי (שעות)",
        max_days_ahead: "כמה ימים קדימה אפשר להזמין",
        max_future_bookings: "כמה הזמנות עתידיות לכל דייר",
        max_spots_per_invite: "כמה חניות אפשר לתת בהזמנת דייר",
        reminder_minutes_before_end: "תזכורת לפני הסוף (דקות)",
        overstay_grace_minutes: "זמן חסד אחרי הסוף (דקות)",
        request_hours_start: "קבלת בקשות מהשעה",
        request_hours_end: "קבלת בקשות עד השעה",
        guest_pass_minutes_after_end: "קישור אורח תקף אחרי הסוף (דקות)",
        guest_arrival_instructions: "הוראות הגעה לאורחים",
        guest_address: "כתובת לניווט",
        retention_bookings_days: "הזמנות (ימים)",
        retention_requests_days: "בקשות (ימים)",
        retention_notifications_days: "התראות (ימים)",
        retention_guest_passes_days: "קישורי אורח (ימים)",
        retention_audit_log_months: "יומן פעולות (חודשים)",
      },
      guestHint: "כתובת, כניסה לחניון וכדומה. לא לכתוב כאן קוד שער.",
      // DR-17: a soft warning while the instructions look like they hold a gate code.
      codeWarning: "נראה שיש כאן קוד. הדף הזה פתוח לכל מי שיש לו את הקישור.",
      codeWords: ["קוד", "שער"],
      addressHint:
        "הכתובת שנפתחת בוויז ובמפות גוגל מדף האורח. כשהשדה ריק, הכפתורים לא מופיעים.",
      hoursOrder: "שעת הסיום צריכה להיות אחרי שעת ההתחלה.",
      openLog: "ליומן הפעולות",
    },
    messages: {
      title: "הודעה לדיירים",
      to: "למי",
      all: "כל הבניין",
      one: "דייר אחד",
      pick: "הדייר",
      pickPlaceholder: "לבחור דייר",
      noMembers: "אין עוד דיירים פעילים בבניין.",
      text: "ההודעה",
      left: (count: number) => `נשארו ${count} תווים.`,
      // Spoken by a screen reader near the limit, not on every key.
      nearlyFull: (count: number) => `נשארו ${count} תווים או פחות.`,
      full: "ההודעה הגיעה לאורך המרבי.",
      how: "ההודעה מגיעה לכל דייר בערוץ ההתראות המועדף: התראה בטלפון או טלגרם. בלי ערוץ, היא נשלחת במייל.",
      limit: "ביממה: עד 3 הודעות לכל הבניין, ועד 10 הודעות לאותו דייר.",
      private: "ביומן הפעולות נשמר רק שנשלחה הודעה ולכמה דיירים, בלי הטקסט.",
      send: "לשלוח",
      confirmAll: "לשלוח את ההודעה לכל הדיירים הפעילים?",
      sent: (count: number) =>
        count === 0
          ? "אין דיירים פעילים שאפשר לשלוח אליהם."
          : count === 1
            ? "ההודעה נשלחה לדייר אחד."
            : `ההודעה נשלחה ל-${count} דיירים.`,
    },
    log: {
      title: "יומן פעולות",
      hint: "הפעולות בבניין, מהחדשה לישנה. את היומן אי אפשר לשנות.",
      empty: "אין עדיין פעולות ביומן.",
      more: "לטעון עוד",
      back: "חזרה להגדרות",
      system: "המערכת",
      deleted: "חשבון שנמחק",
      by: (actor: string) => `על ידי ${actor}`,
      about: (subject: string) => `לגבי ${subject}`,
      actions: {
        "booking.cancel": "ביטול הזמנה",
        "booking.list": "צפייה בהזמנות של חנייה",
        "building.create": "הקמת הבניין",
        "building.join_code": "קוד בניין חדש",
        "building.name": "שם הבניין",
        "building.settings": "שינוי הגדרות",
        "invite.create": "יצירת הזמנה לדייר",
        "invite.accept": "הצטרפות בהזמנה",
        "member.join": "הרשמה עם קוד הבניין",
        "member.approve": "אישור גישה",
        "member.reject": "דחיית הרשמה",
        "member.suspend": "השעיית גישה",
        "member.left": "הסרה מהבניין",
        "member.make_admin": "צירוף לוועד הבית",
        "member.remove_admin": "הסרה מוועד הבית",
        "message.send": "הודעה לדיירים",
        "profile.email_link": "קישור להחלפת מייל",
        "profile.email_change": "החלפת כתובת המייל",
        "map.image": "העלאת שרטוט",
        "map.positions": "סימון חניות בשרטוט",
        "map.delete": "מחיקת שרטוט",
        "spot.add": "הוספת חנייה",
        "spot.edit": "עריכת חנייה",
        "spot.import": "ייבוא חניות",
        "spot.residents": "שינוי הדיירים של חנייה",
        "spot.released": "חנייה נשארה בלי דיירים",
        "system.settings": "זמני שמירה לכל הבניינים",
        "system_admin.grant": "מינוי מנהל מערכת",
      } as Record<string, string>,
      cancelledBy: {
        admin: "בוטל על ידי ועד הבית",
        owner: "בוטל על ידי בעל החנייה",
      } as Record<string, string>,
      leftReason: {
        admin: "על ידי ועד הבית",
        replaced: "דייר מחליף הצטרף",
        deleted: "החשבון נמחק",
      } as Record<string, string>,
      booker: "ביטול על ידי המזמין",
      tenantChange: "חילופי דיירים",
      spots: (labels: string) => `חניות: ${labels}`,
      marked: (count: number) => `${count} חניות מסומנות`,
      fields: (names: string) => `שונו: ${names}`,
      imported: (created: number, updated: number) =>
        `${created} נוספו, ${updated} עודכנו`,
      replaced: (count: number) =>
        count === 1 ? "דייר אחד הוסר מהחניות" : `${count} דיירים הוסרו מהחניות`,
      toAll: (count: number) => `לכל הבניין: ${count} דיירים`,
      toOne: "לדייר אחד",
      bookings: (count: number) =>
        count === 1 ? "הזמנה אחת בוטלה" : `${count} הזמנות בוטלו`,
      links: (count: number) =>
        count === 1 ? "קישור אורח אחד הופסק" : `${count} קישורי אורח הופסקו`,
      requests: (count: number) =>
        count === 1 ? "בקשה אחת נסגרה" : `${count} בקשות נסגרו`,
      rules: (count: number) =>
        count === 1 ? "תבנית קבועה אחת נמחקה" : `${count} תבניות קבועות נמחקו`,
      released: (labels: string) => `נשארו בלי דיירים: ${labels}`,
      onDay: (date: string) => `ליום ${date}`,
      buildingName: (name: string) => `השם: ${name}`,
      added: (names: string) => `נוספו: ${names}`,
      removed: (names: string) => `הוסרו: ${names}`,
      noName: "בלי שם",
      spotFields: {
        number: "מספר",
        floor: "קומה",
        entrance: "כניסה",
        notes: "הערות",
        active: "פעילה",
      } as Record<string, string>,
    },
  },

  system: {
    title: "ניהול המערכת",
    notSystemAdmin: "המסך הזה מיועד למנהל המערכת.",
    retention: "זמני שמירה לכל הבניינים",
    retentionHint:
      "ערך שנקבע כאן גובר על ההגדרה של כל בניין. שדה ריק משאיר את ההחלטה לבניין.",
    notSet: "לא נקבע",
    buildingDefault: (value: number) => `ברירת המחדל של בניין: ${value}`,
    // The audit log's retention has no building value (design review DR-4).
    auditDefault: (value: number) => `שדה ריק: ${value} חודשים, בכל הבניינים. הוועד לא יכול לשנות.`,
    range: (min: number, max: number) => `אפשר מ-${min} עד ${max}.`,
    saved: "זמני השמירה נשמרו.",
    buildings: "בניינים",
    noBuildings: "אין עדיין בניינים.",
    counts: (members: number, spots: number) =>
      `${members} דיירים פעילים · ${spots} חניות`,
    admins: "ועד הבית",
    noAdmins: "אין עדיין ועד בית.",
    appointEmail: "מייל של החשבון",
    appointHint: "החשבון צריך להיות רשום כבר.",
    appoint: "לצרף לוועד",
    appointed: "הצירוף לוועד בוצע.",
    remove: (name: string) => `להסיר את ${name} מהוועד`,
    confirmRemove: (name: string) =>
      `להסיר את ${name} מוועד הבית? החשבון יישאר דייר בבניין.`,
    removed: "ההסרה מהוועד בוצעה.",
    usage: "שימוש מול המכסות החינמיות",
    usageHint: "השימוש ב-Vercel מופיע רק בלוח הבקרה שלו.",
    meters: {
      database: "בסיס הנתונים",
      storage: "קבצים (שרטוטים)",
      activeUsers: "משתמשים פעילים בחודש",
      emails: "מיילים ב-24 השעות האחרונות (כניסה, התראות והזמנות)",
    },
    of: (used: string, limit: string) => `${used} מתוך ${limit}`,
    unknown: "לא ידוע כאן",
    megabytes: (value: string) => `${value} MB`,
    near: "קרוב למכסה",
    databaseAlert: (from: string) =>
      `מ-${from} נשלחת למנהל המערכת התראה, פעם ביום.`,
    largest: "הטבלאות הגדולות",
    largestUnknown: "הרשימה לא נטענה הפעם. אפשר לרענן את המסך.",
    scheduler: "התזמון",
    lastTick: (when: string) => `הפעלה אחרונה: ${when}`,
    neverTicked:
      "התזמון עוד לא רץ. צריך להפעיל את pg_cron (ops/tick-schedule.sql).",
    staleTick:
      "התזמון לא רץ יותר מ-15 דקות. כדאי לבדוק את pg_cron ואת CRON_SECRET.",
    failingTick: (when: string) =>
      `חלק מהמשימות המתוזמנות נכשלות. הפעלה תקינה אחרונה: ${when}. הפרטים ביומן של Vercel.`,
    neverOkTick:
      "חלק מהמשימות המתוזמנות נכשלות מאז ההפעלה הראשונה. הפרטים ביומן של Vercel.",
    faults: "תקלות בהתראות, 7 ימים אחרונים",
    failed: (count: number) =>
      count === 1
        ? "התראה אחת לא הגיעה לאף ערוץ"
        : `${count} התראות לא הגיעו לאף ערוץ`,
    retrying: (count: number) =>
      count === 1
        ? "התראה אחת ממתינה לניסיון נוסף"
        : `${count} התראות ממתינות לניסיון נוסף`,
    noFaults: "אין תקלות.",
  },

  spot: (label: string) => `חנייה ${label}`,
} as const;

export type Strings = typeof he;
