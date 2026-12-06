/* Additive event catalogue extension. Keeps existing family events and preferences intact. */
(function () {
  'use strict';
  function fixedDate(month, day) {
    return function (year) { return new Date(year, month - 1, day, 12); };
  }
  function themeFor(id, category) {
    if (/sport|olympic|football/.test(id)) return 'sports';
    if (/environment/.test(id)) return 'environment';
    if (/students|reading|handwriting/.test(id)) return 'education';
    if (/music|photography/.test(id)) return 'music';
    if (/food/.test(id)) return 'food';
    if (/heart/.test(id)) return 'heart';
    if (/kerala/.test(id)) return 'kerala';
    if (/startup/.test(id)) return 'startup';
    if (/famil|father|grandparent/.test(id)) return 'family';
    if (category === 'India') return 'national';
    return 'creative';
  }
  function greetingMlFor(id) {
    var lines = {
      international_sport_day: 'കായികമനോഭാവവും കൂട്ടായ്മയും സമാധാനവും വളരട്ടെ. ആശംസകൾ!',
      olympic_day: 'മികവിന്റെയും സൗഹൃദത്തിന്റെയും കായികമനോഭാവത്തിന്റെയും ദിനാശംസകൾ.',
      world_football_day: 'കളിയിലും ജീവിതത്തിലും ടീം സ്പിരിറ്റും സന്തോഷവും നിറയട്ടെ.',
      world_environment_education_day: 'പ്രകൃതിയെ അറിയാനും സ്നേഹിക്കാനും സംരക്ഷിക്കാനും നമുക്ക് ഒരുമിക്കാം.',
      kerala_formation_day_extra: 'കേരളത്തിന്റെ ഭാഷയ്ക്കും സംസ്കാരത്തിനും പൈതൃകത്തിനും ഹൃദയം നിറഞ്ഞ ആശംസകൾ.',
      national_reading_day: 'വായനയിലൂടെ അറിവിന്റെയും ചിന്തയുടെയും പുതിയ ലോകങ്ങൾ തുറക്കട്ടെ.',
      world_heart_day: 'ആരോഗ്യവും കരുതലും നിറഞ്ഞ ജീവിതം എല്ലാവർക്കും ആശംസിക്കുന്നു.',
      world_food_day_extra: 'എല്ലാവർക്കും പോഷകസമൃദ്ധമായ ആഹാരം ലഭിക്കുന്ന നല്ല ലോകം ഉണ്ടാകട്ടെ.',
      international_day_of_families_extra: 'കുടുംബബന്ധങ്ങളിലെ സ്നേഹവും കരുതലും എന്നും നിലനിൽക്കട്ടെ.'
    };
    return lines[id] || 'ഈ പ്രത്യേക ദിനം സന്തോഷവും അറിവും ഐക്യവും നിറഞ്ഞതാകട്ടെ. ഹൃദയം നിറഞ്ഞ ആശംസകൾ!';
  }
  function greetingFor(id, title) {
    var greetings = {
      international_sport_day: 'Let sport bring people together through teamwork, respect and peace.',
      olympic_day: 'Celebrating the spirit of excellence, friendship and respect.',
      world_football_day: 'Wishing everyone teamwork, joy and a love of the beautiful game.',
      world_environment_education_day: 'Let us learn, care for nature and protect our shared home.',
      kerala_formation_day_extra: 'Celebrating Kerala’s heritage, language, culture and people.',
      national_reading_day: 'May every book open a new door to knowledge and imagination.',
      world_heart_day: 'Wishing everyone a healthy heart and a caring community.',
      world_food_day_extra: 'May everyone have access to safe, healthy and nourishing food.',
      international_day_of_families_extra: 'Celebrating the love, care and strength that families share.'
    };
    return greetings[id] || ('Warm wishes on ' + title + '. May this day bring learning, joy and togetherness.');
  }
  function item(id, title, ml, emoji, month, day, category, description) {
    return {
      id: id, title: title, shortTitle: title, mlTitle: ml || title,
      greeting: greetingFor(id, title), emoji: emoji || '🌍', theme: themeFor(id, category),
      isLunar: false, isIslamic: false, category: category || 'International',
      description: description || greetingMlFor(id),
      wishesTemplates: [title + ' · Best wishes to everyone.'],
      getDateForYear: fixedDate(month, day)
    };
  }
  function add() {
    var api = window.FTCelebrations;
    if (!api || !Array.isArray(api.COMMON_CELEBRATIONS)) return false;
    var list = [
      ['international_sport_day','International Day of Sport for Development and Peace','കായികത്തിലൂടെ വികസനത്തിനും സമാധാനത്തിനുമുള്ള അന്താരാഷ്ട്ര ദിനം','🏃',4,6,'Sports'],
      ['olympic_day','Olympic Day','ഒളിമ്പിക് ദിനം','🏅',6,23,'Sports'],
      ['world_football_day','World Football Day','ലോക ഫുട്ബോൾ ദിനം','⚽',5,25,'Sports'],
      ['international_music_day','International Music Day','അന്താരാഷ്ട്ര സംഗീത ദിനം','🎵',10,1,'International'],
      ['world_photography_day','World Photography Day','ലോക ഫോട്ടോഗ്രാഫി ദിനം','📷',8,19,'International'],
      ['world_students_day','World Students’ Day','ലോക വിദ്യാർത്ഥി ദിനം','🎓',10,15,'International'],
      ['fathers_day','Father’s Day','പിതൃദിനം','👨‍👧‍👦',6,21,'Family'],
      ['grandparents_day','Grandparents’ Day','മുത്തശ്ശൻ-മുത്തശ്ശി ദിനം','👵',9,13,'Family'],
      ['international_day_of_families_extra','International Day of Families','അന്താരാഷ്ട്ര കുടുംബദിനം','👨‍👩‍👧‍👦',5,15,'Family'],
      ['world_environment_education_day','World Environmental Education Day','ലോക പരിസ്ഥിതി വിദ്യാഭ്യാസ ദിനം','🌱',1,26,'Awareness'],
      ['kerala_formation_day_extra','Kerala Formation Day','കേരളപ്പിറവി ദിനം','🌴',11,1,'Kerala'],
      ['national_startup_day','National Startup Day (India)','ദേശീയ സ്റ്റാർട്ടപ്പ് ദിനം','💡',1,16,'India'],
      ['national_reading_day','National Reading Day (India)','ദേശീയ വായനാദിനം','📚',6,19,'India'],
      ['national_handwriting_day','National Handwriting Day','ദേശീയ കൈയക്ഷര ദിനം','✍️',1,23,'International'],
      ['world_heart_day','World Heart Day','ലോക ഹൃദയദിനം','❤️',9,29,'Awareness'],
      ['world_food_day_extra','World Food Day','ലോക ഭക്ഷ്യദിനം','🍎',10,16,'Awareness']
    ];
    var known = new Set(api.COMMON_CELEBRATIONS.map(function (x) { return x.id; }));
    list.forEach(function (x) {
      if (!known.has(x[0])) api.COMMON_CELEBRATIONS.push(item.apply(null, x));
    });
    if (typeof window.renderUpcomingEvents === 'function') window.renderUpcomingEvents();
    return true;
  }
  if (!add()) {
    var tries = 0, timer = setInterval(function () {
      tries++;
      if (add() || tries > 30) clearInterval(timer);
    }, 150);
  }
})();
