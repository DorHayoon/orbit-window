// The bootstrap runs before first paint to avoid a flash in the wrong direction.
(() => {
  const words={
    world:['A 3D view that follows your head position','סביבת תלת־ממד המשתנה לפי נקודת המבט'],
    cam:['Start camera','הפעלת מצלמה'], stop:['Stop camera','כיבוי מצלמה'], cancel:['Cancel','ביטול'],
    camTip:['Track your head on this device. No images are saved.','מעקב ראש מקומי. התמונה אינה נשמרת.'],
    stopTip:['Stop tracking and turn off the camera','עצירת המעקב וכיבוי המצלמה'],
    settings:['Display settings','הגדרות תצוגה'], close:['Close settings','סגירת הגדרות'],
    full:['Full screen','מסך מלא'], shrink:['Exit full screen','יציאה ממסך מלא'],
    demo:['Demo mode','מצב הדגמה'], mouse:['Mouse mode','מצב עכבר'], touch:['Touch mode','מצב מגע'],
    loading:['Loading tracker','טוען את המעקב'],requesting:['Awaiting access','ממתין לאישור'],
    searching:['Finding your face','מחפש פנים'],tracking:['Head tracking on','מעקב ראש פעיל'],lost:['Face out of view','הפנים מחוץ לתמונה'],
    preview:['Camera preview','תצוגה מקדימה של המצלמה'],
    manualMouse:['Mouse control','שליטה בעכבר'],manualTouch:['Touch control','שליטה במגע'],back:['Resume demo','חזרה להדגמה'],
    center:['Recenter','מרכוז מחדש'], scenes:['Choose a scene','בחירת סצנה'],s0:['Golden Knot','קשר הזהב'],s1:['Rings of Saturn','טבעות שבתאי'],s2:['Into the Deep','במעמקים'],
    pause:['Pause motion','השהיית התנועה'], play:['Resume motion','המשך התנועה'], space:['Space','רווח'],
    language:['Language','שפה'], system:['Automatic','אוטומטי'],
    desktopGuide:['Look straight at the middle of the screen when starting the camera. Once calibrated, lean to either side or move closer.','שבו מול מרכז המסך והביטו ישר בזמן הפעלת המצלמה. לאחר הכיול, זוזו לצדדים או התקרבו למסך.'],
    mobileGuide:['Hold the screen at eye level as you start the camera. Move your head to look around. With the camera off, drag to look around and pinch to zoom.','החזיקו את המסך בגובה העיניים בהפעלת המצלמה. הזיזו את הראש כדי לשנות זווית. כשהמצלמה כבויה, גררו באצבע לשינוי הזווית וצבטו בשתי אצבעות לשינוי המרחק.'],
    sensitivity:['Motion sensitivity','רגישות התנועה'],distance:['Viewing distance','מרחק מהמסך'],height:['Display height','גובה שטח התצוגה'],deviceSize:['Screen length','אורך המסך'],cm:[' cm',' ס״מ'],
    reset:['Reset display settings','איפוס הגדרות התצוגה'],
    private:['Camera images stay on this device. Nothing is recorded or shared.','תמונת המצלמה מעובדת במכשיר בלבד. אין הקלטה או שיתוף.'],
    details:['Privacy and licenses','פרטיות ורישיונות'],
    processing:['The camera starts only when you tap Start camera and allow access. Orbit estimates the position of one viewer using the local MediaPipe Face Landmarker. Each frame is discarded after processing. Turning the camera off releases it and clears the tracking session.','המצלמה מתחילה לפעול רק בלחיצה על הפעלת מצלמה ובאישור גישה. המודל המקומי MediaPipe Face Landmarker מעריך את מיקומו של צופה אחד. כל תמונה נמחקת אחרי העיבוד. כיבוי המצלמה משחרר אותה ומוחק את נתוני המעקב מהזיכרון.'],
    local:['Only your language and display preferences are saved locally. No audio is requested. Orbit collects no analytics and sends no images, face landmarks or tracking data anywhere.','רק העדפות השפה והתצוגה נשמרות מקומית. אין בקשת גישה למיקרופון או איסוף נתוני שימוש. תמונות, נקודות ציון בפנים ונתוני מעקב אינם נשלחים לשום גורם.'],
    licenses:['Open a license below to read its original terms.','בחרו ברישיון לקריאת תנאיו בשפת המקור.'],
    missingLicense:['License text unavailable. Please reinstall the complete app.','טקסט הרישיון אינו זמין. התקינו מחדש את היישום המלא.'],
    keys:['Scenes','סצנות'],shortcut:['Center','מרכוז'],
    NotFoundError:['No camera found. Connect a webcam and try again.','לא נמצאה מצלמה. חברו מצלמת רשת ונסו שוב.'],
    NotAllowedError:['Camera permission is off. Allow camera access for this site in your browser and in your system privacy settings, then try again.','אין הרשאה למצלמה. אפשרו גישה בהגדרות האתר בדפדפן ובהגדרות הפרטיות במערכת ונסו שוב.'],
    deniedMobile:['Camera access was denied. Allow Orbit Window to use the camera in Android Settings → Apps → Orbit Window → Permissions.','אין הרשאה למצלמה. בהגדרות Android פתחו יישומים, בחרו ב־Orbit Window, פתחו הרשאות ואפשרו גישה למצלמה.'],
    noMobile:['No front camera was found. You can use touch controls.','לא נמצאה מצלמה קדמית. ניתן לשלוט בתצוגה באמצעות מגע.'],
    NotReadableError:['The camera is unavailable. Close other apps that use it and try again.','אין גישה למצלמה. סגרו יישומים אחרים שמשתמשים בה ונסו שוב.'],
    ModelError:['The local tracker could not load. Restart Orbit Window and check the app files.','לא ניתן לטעון את המעקב המקומי. בדקו שקובצי היישום שלמים ופתחו אותו מחדש.'],
    ModelMobile:['Tracking could not start. Update Android System WebView and restart the app. Touch controls are still available.','לא ניתן להפעיל מעקב. עדכנו את Android System WebView ופתחו את היישום מחדש. ניתן להמשיך באמצעות מגע.'],
    NotSupportedError:['Open Orbit Window from its launcher to use the camera.','פתחו את התצוגה דרך Orbit Window.exe כדי לאפשר שימוש במצלמה.'],
    error:['The camera could not start. Check that it is available and try again.','הפעלת המצלמה נכשלה. בדקו את החיבור ונסו שוב.'],
    started:['Calibrated. Lean to either side or move closer.','המרכוז הושלם. זוזו מעט לצדדים והתקרבו למסך.'],
    seek:['Face the camera and make sure your face is well lit.','הביטו ישירות למצלמה ודאגו לתאורה על הפנים.'],
    prompt:['Allow camera access and look straight at the screen.','אשרו גישה למצלמה והביטו ישר אל מרכז המסך.'],
    centered:['View recentered','נקודת המבט חזרה למרכז'],noFace:['No face detected. Look at the camera and try again.','לא זוהו פנים. הביטו למצלמה ונסו שוב.'],
    move:['Move the pointer to look around. Scroll to move closer or farther away.','הזיזו את העכבר לשינוי הזווית. גללו כדי להתקרב ולהתרחק.'],
    drag:['Drag to look around. Pinch to zoom. Double-tap to recenter.','גררו לשינוי הזווית. צבטו בשתי אצבעות לשינוי המרחק. הקישו פעמיים למרכוז.'],
    fullError:['Full screen is unavailable in this window.','המעבר למסך מלא אינו זמין בחלון הזה.'],
    loadError:['Could not load this scene. Check the app files.','טעינת הסצנה נכשלה. בדקו שקובצי היישום שלמים.'],
    webgl:['Orbit requires WebGL 2. Turn on hardware acceleration in Chrome or Edge, then reopen the app.','התצוגה דורשת WebGL 2. בדקו שהאצת החומרה פעילה ב־Chrome או ב־Edge ופתחו מחדש את היישום.'],
    webglMobile:['Orbit needs WebGL 2. Update Android System WebView and restart the app.','התצוגה דורשת WebGL 2. עדכנו את Android System WebView ופתחו את היישום מחדש.']
  };
  let choice='auto';
  try { choice=localStorage.getItem('orbit-language')||'auto' }catch{}
  function set(value,save=true){
    choice=['he','en'].includes(value)?value:'auto';
    const he=choice==='he'||(choice==='auto'&&/^(he|iw)(-|$)/i.test(navigator.language));
    document.documentElement.lang=he?'he':'en';
    document.documentElement.dir=he?'rtl':'ltr';
    if(save)try {localStorage.setItem('orbit-language',choice)}catch{}
  }
  set(choice,false);
  window.orbitWords={set,get value(){return choice},t:key=>(words[key]||words.error)[document.documentElement.lang==='he'?1:0]};
})();

