/* Additive module for SmR വേരും തളിരും:
   1. FTAddresses    - Structured address composition, Google Maps URLs, Haversine distance
   2. FTCelebrations - 16 Common + Islamic festivals (2025-2030), Hijri calendar, Moon-Sighting offset & server sync
   3. FTMusic        - Polyphonic WebAudio melodies (Birthday variants, Onam, Christmas, Islamic Oud/Nay, New Year, Festive, Wedding)
   4. FTGreetingCard - 1080x1350 themed Canvas PNG Greeting Card renderer, download & share
   5. FTMap          - Interactive Family Map (Google Maps JS or zero-key Leaflet/OSM fallback), clustering, lines, Route Planner, Pin Picker */
(function () {
  'use strict';

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var isAdmin = function () { return window.FT_ROLE === 'admin'; };

  /* ==========================================================================
     1. STRUCTURED ADDRESSES & GEO HELPERS
     ========================================================================== */
  function composeFullAddress(parts) {
    if (!parts || typeof parts !== 'object') return '';
    var houseName = String(parts.houseName || '').trim();
    var street = String(parts.street || '').trim();
    var landmark = String(parts.landmark || '').trim();
    var city = String(parts.city || '').trim();
    var district = String(parts.district || '').trim();
    var state = String(parts.state || '').trim();
    var pincode = String(parts.pincode || '').trim();
    var country = String(parts.country || '').trim();

    var segments = [];
    if (houseName) segments.push(houseName);
    if (street && street.toLowerCase() !== houseName.toLowerCase()) segments.push(street);
    if (landmark) segments.push('Near ' + landmark.replace(/^near\s+/i, ''));
    if (city && !segments.some(function (s) { return s.toLowerCase() === city.toLowerCase(); })) segments.push(city);
    if (district && district.toLowerCase() !== city.toLowerCase()) segments.push(district);
    if (state && pincode) segments.push(state + ' - ' + pincode);
    else if (state) segments.push(state);
    else if (pincode) segments.push(pincode);
    if (country) segments.push(country);

    if (segments.length) return segments.join(', ');
    return String(parts.address || '').trim();
  }

  function getMemberAddressText(p, c) {
    var merged = Object.assign({}, p || {}, (c && !c.hidden) ? c : {});
    return composeFullAddress(merged) || String(merged.address || '').trim();
  }

  function buildGoogleMapsSearchUrl(address, lat, lng) {
    if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
      return 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lng;
    }
    var clean = String(address || '').trim();
    if (!clean) return 'https://www.google.com/maps';
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(clean);
  }

  function buildGoogleMapsDirectionsUrl(address, lat, lng) {
    if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
      return 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng;
    }
    var clean = String(address || '').trim();
    if (!clean) return 'https://www.google.com/maps';
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(clean);
  }

  function buildGoogleMapsRouteUrl(origin, destination, travelMode) {
    var fmt = function (pt) {
      if (pt && typeof pt.lat === 'number' && typeof pt.lng === 'number' && Number.isFinite(pt.lat) && Number.isFinite(pt.lng)) {
        return pt.lat + ',' + pt.lng;
      }
      return String((pt && pt.address) || '').trim();
    };
    var o = fmt(origin), d = fmt(destination);
    var modeParam = travelMode === 'WALKING' || travelMode === 'walking' ? 'walking' : 'driving';
    if (!o || !d) return buildGoogleMapsDirectionsUrl(destination && destination.address, destination && destination.lat, destination && destination.lng);
    return 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(o) + '&destination=' + encodeURIComponent(d) + '&travelmode=' + modeParam;
  }

  function haversineKm(a, b) {
    if (!a || !b) return 0;
    var toRad = function (deg) { return (deg * Math.PI) / 180; };
    var R = 6371;
    var dLat = toRad(b.lat - a.lat);
    var dLng = toRad(b.lng - a.lng);
    var sinLat = Math.sin(dLat / 2);
    var sinLng = Math.sin(dLng / 2);
    var h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function formatDurationMinutes(totalMinutes) {
    if (typeof totalMinutes !== 'number' || !Number.isFinite(totalMinutes) || totalMinutes <= 0) return '';
    var minsAll = Math.max(1, Math.round(totalMinutes));
    var hrs = Math.floor(minsAll / 60);
    var mins = minsAll % 60;
    if (hrs <= 0) return mins + ' min';
    if (mins === 0) return hrs + ' hr';
    return hrs + ' hr ' + mins + ' min';
  }

  function extractStructuredFromNominatim(data) {
    var addr = (data && data.address) || {};
    var houseName = addr.house_name || addr.house_number || addr.building || '';
    var street = [addr.road, addr.neighbourhood, addr.suburb, addr.village].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ');
    var city = addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
    var district = addr.state_district || addr.county || '';
    var state = addr.state || '';
    var pincode = addr.postcode || '';
    var country = addr.country || '';
    var out = {
      houseName: houseName,
      street: street,
      landmark: '',
      city: city,
      district: district,
      state: state,
      pincode: pincode,
      country: country,
      address: (data && data.display_name) || ''
    };
    out.address = composeFullAddress(out) || out.address;
    return out;
  }

  function extractStructuredFromGooglePlace(components, formattedAddress, displayName) {
    var list = Array.isArray(components) ? components : [];
    var find = function () {
      for (var i = 0; i < arguments.length; i++) {
        var tp = arguments[i];
        var hit = list.find(function (c) { return Array.isArray(c.types) && c.types.indexOf(tp) >= 0; });
        if (hit && (hit.long_name || hit.longText || hit.short_name || hit.shortText)) {
          return String(hit.long_name || hit.longText || hit.short_name || hit.shortText).trim();
        }
      }
      return '';
    };
    var premise = find('subpremise', 'premise');
    var num = find('street_number');
    var route = find('route');
    var sub2 = find('sublocality_level_2', 'neighborhood');
    var sub1 = find('sublocality_level_1', 'sublocality');
    var city = find('locality', 'administrative_area_level_3', 'postal_town');
    var district = find('administrative_area_level_2');
    var state = find('administrative_area_level_1');
    var pincode = find('postal_code');
    var country = find('country');
    var houseName = [premise, num].filter(Boolean).join(', ');
    if (!houseName && displayName) {
      var clean = String(displayName).trim();
      if (clean && clean.toLowerCase() !== city.toLowerCase() && clean.toLowerCase() !== district.toLowerCase()) houseName = clean;
    }
    var street = [route, sub2, sub1].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ');
    var out = { houseName: houseName, street: street, landmark: '', city: city, district: district, state: state, pincode: pincode, country: country, address: formattedAddress || '' };
    out.address = composeFullAddress(out) || formattedAddress || '';
    return out;
  }

  function extractStructuredFromPhoton(feature) {
    var prop = (feature && feature.properties) || {};
    var city = String(prop.city || prop.town || prop.village || prop.locality || '').trim();
    var district = String(prop.district || prop.county || '').trim();
    var state = String(prop.state || '').trim();
    var pincode = String(prop.postcode || '').trim();
    var country = String(prop.country || '').trim();
    var rawHouse = [prop.housenumber, prop.name].filter(Boolean).join(', ').trim();
    var houseName = (rawHouse && rawHouse.toLowerCase() !== city.toLowerCase() && rawHouse.toLowerCase() !== district.toLowerCase() && rawHouse.toLowerCase() !== state.toLowerCase()) ? rawHouse : '';
    var street = String(prop.street || prop.locality || '').trim();
    var out = {
      houseName: houseName,
      street: street,
      landmark: '',
      city: city,
      district: district,
      state: state,
      pincode: pincode,
      country: country,
      address: ''
    };
    out.address = composeFullAddress(out);
    return out;
  }

  window.FTAddresses = {
    composeFullAddress: composeFullAddress,
    getMemberAddressText: getMemberAddressText,
    buildGoogleMapsSearchUrl: buildGoogleMapsSearchUrl,
    buildGoogleMapsDirectionsUrl: buildGoogleMapsDirectionsUrl,
    buildGoogleMapsRouteUrl: buildGoogleMapsRouteUrl,
    haversineKm: haversineKm,
    formatDurationMinutes: formatDurationMinutes,
    extractStructuredFromNominatim: extractStructuredFromNominatim,
    extractStructuredFromPhoton: extractStructuredFromPhoton,
    extractStructuredFromGooglePlace: extractStructuredFromGooglePlace
  };

  /* ==========================================================================
     2. COMMON CELEBRATIONS & FULL ISLAMIC CALENDAR + MOON-SIGHTING SYNC
     ========================================================================== */
  var PREFS_KEY = 'ourFamilyCelebrationPrefs';
  var DISABLED_KEY = 'ourFamilyDisabledCelebrations';

  function makeFixedDate(m, d) {
    return function (year) { return new Date(year, m - 1, d, 12); };
  }
  function makeMappedDate(map, fm, fd) {
    return function (year) {
      var entry = map[year];
      if (entry) return new Date(year, entry[0] - 1, entry[1], 12);
      return new Date(year, fm - 1, fd, 12);
    };
  }
  function getEasterSundayDate(year) {
    var a = year % 19, b = Math.floor(year / 100), c = year % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day, 12);
  }
  function addDays(date, days) {
    var cp = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    cp.setDate(cp.getDate() + days);
    return cp;
  }
  function toIsoDateString(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parseIsoDateNoon(value) {
    var m = String(value || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
    if (dt.getFullYear() !== Number(m[1]) || dt.getMonth() !== Number(m[2]) - 1 || dt.getDate() !== Number(m[3])) return null;
    return dt;
  }
  function dayDiff(target, now) {
    var a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var b = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  var COMMON_CELEBRATIONS = [
    {
      id: 'onam', title: 'Onam (Thiruvonam)', shortTitle: 'Onam', mlTitle: 'തിരുവോണം',
      greeting: 'Happy Onam! · ഏവർക്കും ഹൃദയം നിറഞ്ഞ തിരുവോണാശംസകൾ!',
      emoji: '🌼', theme: 'onam', isLunar: true, isIslamic: false,
      description: 'Kerala’s harvest festival of Pookkalam, Onasadya, harmony, and family togetherness.',
      wishesTemplates: [
        'ഏവർക്കും ഹൃദയം നിറഞ്ഞ തിരുവോണാശംസകൾ! ഐശ്വര്യവും സന്തോഷവും സ്നേഹവും എന്നും നിറഞ്ഞുനിൽക്കട്ടെ.',
        'Happy Onam to everyone in our വേരും തളിരും family! Wishing our whole family joy, prosperity, and warm memories together.',
        'പൂക്കളവും ഓണസദ്യയും പോലെ മധുരതരമായ ഒത്തുചേരലുകൾ നമ്മുടെ കുടുംബത്തിൽ എന്നുമുണ്ടാകട്ടെ. Happy Thiruvonam!'
      ],
      getDateForYear: makeMappedDate({ 2025: [9, 5], 2026: [8, 26], 2027: [9, 12], 2028: [9, 1], 2029: [8, 22], 2030: [9, 11] }, 9, 1)
    },
    {
      id: 'christmas', title: 'Christmas (Xmas)', shortTitle: 'Christmas', mlTitle: 'ക്രിസ്മസ്',
      greeting: 'Merry Christmas! · ഏവർക്കും സ്നേഹത്തിന്റെയും സമാധാനത്തിന്റെയും ക്രിസ്മസ് ആശംസകൾ!',
      emoji: '🎄', theme: 'christmas', isLunar: false, isIslamic: false,
      description: 'Season of peace, joy, carols, glowing stars, and sharing warmth across every household.',
      wishesTemplates: [
        'Merry Christmas to our entire വേരും തളിരും family! May peace, warmth, and festive joy fill every home.',
        'ഏവർക്കും സ്നേഹത്തിന്റെയും സമാധാനത്തിന്റെയും ഹൃദയം നിറഞ്ഞ ക്രിസ്മസ് ആശംസകൾ!',
        'Wishing all our family members near and far a bright, blessed, and joyful Christmas celebration!'
      ],
      getDateForYear: makeFixedDate(12, 25)
    },
    {
      id: 'new_year', title: 'New Year’s Day', shortTitle: 'New Year', mlTitle: 'പുതുവത്സരം',
      greeting: 'Happy New Year! · ഏവർക്കും ഐശ്വര്യപൂർണ്ണമായ പുതുവത്സരാശംസകൾ!',
      emoji: '🎆', theme: 'new_year', isLunar: false, isIslamic: false,
      description: 'Welcoming a fresh year of health, unity, and blessed milestones for all generations.',
      wishesTemplates: [
        'Happy New Year to everyone in our family tree! Wishing good health, peace, and memorable gatherings ahead.',
        'ഏവർക്കും സ്നേഹവും സന്തോഷവും ആരോഗ്യവും നിറഞ്ഞ പുതുവത്സരാശംസകൾ!',
        'Here is to another year of love, unity, and cherished family stories together. Happy New Year!'
      ],
      getDateForYear: makeFixedDate(1, 1)
    },
    {
      id: 'ramadan_start', title: 'Ramadan Begins', shortTitle: 'Ramadan', mlTitle: 'റമദാൻ വ്രതാരംഭം',
      greeting: 'Ramadan Mubarak! · ഏവർക്കും പരിശുദ്ധ റമദാൻ ആശംസകൾ!',
      emoji: '☪️', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: '1 Ramadan',
      description: 'Blessed month of fasting, prayer, charity, Suhoor, and Iftar family gatherings.',
      wishesTemplates: [
        'Ramadan Mubarak to our entire family! May this blessed month bring peace, forgiveness, and abundant Barakah to every home.',
        'ഏവർക്കും പരിശുദ്ധ റമദാൻ ആശംസകൾ! പ്രാർത്ഥനകളും നോമ്പും നമ്മുടെ കുടുംബത്തിൽ സമാധാനം നിറയ്ക്കട്ടെ.',
        'Wishing all our family members a spiritually uplifting Ramadan filled with love, health, and warm Iftar moments.'
      ],
      getDateForYear: makeMappedDate({ 2026: [2, 19], 2027: [2, 8], 2028: [1, 28], 2029: [1, 16], 2030: [1, 6] }, 2, 10)
    },
    {
      id: 'laylat_al_qadr', title: 'Laylat al-Qadr (27th Night)', shortTitle: 'Laylat al-Qadr', mlTitle: 'ലൈലത്തുൽ ഖദ്ർ',
      greeting: 'Blessed Laylat al-Qadr · പ്രാർത്ഥനാനിർഭരമായ ലൈലത്തുൽ ഖദ്ർ ആശംസകൾ!',
      emoji: '✨', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: '27 Ramadan',
      description: 'The Night of Decree, a night of heartfelt Duas, mercy, and spiritual peace.',
      wishesTemplates: [
        'May Allah accept all our prayers on this blessed night of Laylat al-Qadr and shower mercy upon our whole family.',
        'പരിശുദ്ധ ലൈലത്തുൽ ഖദ്റിന്റെ രാത്രിയിൽ നമ്മുടെ കുടുംബത്തിന് ആയുസ്സും ആരോഗ്യവും സമാധാനവും ലഭിക്കട്ടെ എന്ന് പ്രാർത്ഥിക്കുന്നു.',
        'Remembering all our loved ones, living and departed, in our prayers on this sacred night.'
      ],
      getDateForYear: makeMappedDate({ 2026: [3, 16], 2027: [3, 6], 2028: [2, 23], 2029: [2, 11], 2030: [2, 1] }, 3, 6)
    },
    {
      id: 'eid_fitr', title: 'Eid al-Fitr', shortTitle: 'Eid al-Fitr', mlTitle: 'ചെറിയ പെരുന്നാൾ',
      greeting: 'Eid Mubarak! · ഏവർക്കും ഈദ് മുബാറക് · ചെറിയ പെരുന്നാൾ ആശംസകൾ!',
      emoji: '🌙', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: '1 Shawwal',
      description: 'Joyous celebration of gratitude, Zakat al-Fitr, feasts, and family unity.',
      wishesTemplates: [
        'Eid Mubarak to our entire family! May peace, mercy, and happiness illuminate every home.',
        'ഏവർക്കും ഹൃദയം നിറഞ്ഞ ചെറിയ പെരുന്നാൾ ആശംസകൾ! ഈദ് മുബാറക്!',
        'Wishing all our dear relatives a blessed Eid filled with laughter, gratitude, and togetherness.'
      ],
      getDateForYear: makeMappedDate({ 2025: [3, 31], 2026: [3, 20], 2027: [3, 9], 2028: [2, 26], 2029: [2, 14], 2030: [2, 4] }, 3, 20)
    },
    {
      id: 'eid_adha', title: 'Eid al-Adha', shortTitle: 'Eid al-Adha', mlTitle: 'ബലിപെരുന്നാൾ',
      greeting: 'Eid Mubarak! · ഏവർക്കും ബലിപെരുന്നാൾ ആശംസകൾ!',
      emoji: '🕌', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: '10 Dhul Hijjah',
      description: 'Festival of devotion, sharing, and heartfelt prayers across generations.',
      wishesTemplates: [
        'Eid al-Adha Mubarak! Wishing every household in our family tree peace, blessings, and harmony.',
        'ഏവർക്കും സ്നേഹത്തിന്റെയും ത്യാഗത്തിന്റെയും ബലിപെരുന്നാൾ ആശംസകൾ!',
        'Warm Eid al-Adha wishes to all family members near and far. May our bond stay ever strong.'
      ],
      getDateForYear: makeMappedDate({ 2025: [6, 7], 2026: [5, 27], 2027: [5, 17], 2028: [5, 5], 2029: [4, 24], 2030: [4, 13] }, 5, 20)
    },
    {
      id: 'islamic_new_year', title: 'Islamic New Year (1st Muharram)', shortTitle: 'Hijri New Year', mlTitle: 'ഹിജ്റ പുതുവത്സരം',
      greeting: 'Hijri New Year Mubarak! · ഏവർക്കും ഹിജ്റ പുതുവത്സരാശംസകൾ!',
      emoji: '🌌', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: '1 Muharram',
      description: 'Beginning of the Islamic Hijri year, praying for Barakah, health, and unity.',
      wishesTemplates: [
        'Wishing our entire family a peaceful and blessed Hijri New Year! May the year ahead bring health and harmony.',
        'ഏവർക്കും സമാധാനവും ഐശ്വര്യവും നിറഞ്ഞ ഹിജ്റ പുതുവത്സരാശംസകൾ!',
        'May this Muharram bring renewed faith, gratitude, and closeness among all our relatives.'
      ],
      getDateForYear: makeMappedDate({ 2026: [6, 16], 2027: [6, 6], 2028: [5, 25], 2029: [5, 14], 2030: [5, 4] }, 6, 6)
    },
    {
      id: 'milad_un_nabi', title: 'Milad un-Nabi (Eid-e-Milad)', shortTitle: 'Milad un-Nabi', mlTitle: 'നബിദിനം',
      greeting: 'Eid Milad-un-Nabi Mubarak! · ഏവർക്കും നബിദിനാശംസകൾ!',
      emoji: '🕌', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: "12 Rabi' al-Awwal",
      description: 'Celebrating compassion, kindness, mercy, and Prophetic teachings of brotherhood.',
      wishesTemplates: [
        'Warm Milad un-Nabi wishes to everyone in our family! May kindness, humility, and peace guide every step.',
        'ഏവർക്കും സ്നേഹത്തിന്റെയും കാരുണ്യത്തിന്റെയും നബിദിനാശംസകൾ!',
        'Wishing our family peace, brotherhood, and blessings on this auspicious day of Eid-e-Milad.'
      ],
      getDateForYear: makeMappedDate({ 2026: [8, 26], 2027: [8, 14], 2028: [8, 4], 2029: [7, 24], 2030: [7, 13] }, 8, 14)
    },
    {
      id: 'shab_e_barat', title: 'Shab-e-Barat', shortTitle: 'Shab-e-Barat', mlTitle: 'ബറാഅത്ത് രാവ്',
      greeting: 'Shab-e-Barat Mubarak! · ഏവർക്കും ബറാഅത്ത് രാവ് ആശംസകൾ!',
      emoji: '🕯️', theme: 'eid', isIslamic: true, isLunar: true, hijriLabel: "15 Sha'ban",
      description: 'Night of forgiveness, prayers, and remembering elders & departed family members.',
      wishesTemplates: [
        'May this blessed night of Shab-e-Barat bring forgiveness, peace, and mercy to all our living and departed family members.',
        'ബറാഅത്ത് രാവിൽ നമ്മുടെ കുടുംബാംഗങ്ങളുടെ ആരോഗ്യത്തിനും സമാധാനത്തിനും മൺമറഞ്ഞവർക്കുമായി പ്രാർത്ഥിക്കുന്നു.',
        'Warm prayers and peace to every household on Shab-e-Barat.'
      ],
      getDateForYear: makeMappedDate({ 2026: [2, 3], 2027: [1, 23], 2028: [1, 12], 2029: [1, 1], 2030: [12, 21] }, 1, 23)
    },
    {
      id: 'vishu', title: 'Vishu', shortTitle: 'Vishu', mlTitle: 'വിഷു',
      greeting: 'Happy Vishu! · ഏവർക്കും ഐശ്വര്യത്തിന്റെ വിഷു ആശംസകൾ!',
      emoji: '🪔', theme: 'vishu', isLunar: true, isIslamic: false,
      description: 'Vishukkani, golden Konnappoo, Vishukkaineettam, and auspicious beginnings.',
      wishesTemplates: [
        'ഏവർക്കും സ്നേഹവും സമൃദ്ധിയും നിറഞ്ഞ വിഷു ആശംസകൾ! കണിക്കൊന്ന പോലെ എന്നും പ്രകാശം നിറയട്ടെ.',
        'Happy Vishu to all our family members! May the golden blessings of Vishukkani bring health and prosperity.',
        'വിഷുക്കൈനീട്ടവും സന്തോഷവും നിറഞ്ഞ ഒരു വർഷം നമ്മുടെ കുടുംബത്തിന് ആശംസിക്കുന്നു!'
      ],
      getDateForYear: makeMappedDate({ 2025: [4, 14], 2026: [4, 15], 2027: [4, 15], 2028: [4, 14], 2029: [4, 14], 2030: [4, 15] }, 4, 14)
    },
    {
      id: 'easter', title: 'Easter Sunday', shortTitle: 'Easter', mlTitle: 'ഈസ്റ്റർ',
      greeting: 'Happy Easter! · ഏവർക്കും ഉയിർപ്പ് തിരുന്നാൾ ആശംസകൾ!',
      emoji: '🕊️', theme: 'easter', isLunar: true, isIslamic: false,
      description: 'Celebration of renewal, hope, grace, and joyous family feasts.',
      wishesTemplates: [
        'Happy Easter to everyone in our family! May hope, grace, and peace fill every heart.',
        'ഏവർക്കും പ്രത്യാശയുടെയും സ്നേഹത്തിന്റെയും ഈസ്റ്റർ ആശംസകൾ!',
        'Wishing our entire family a blessed Easter Sunday together with warmth and gratitude.'
      ],
      getDateForYear: getEasterSundayDate
    },
    {
      id: 'diwali', title: 'Diwali (Deepavali)', shortTitle: 'Diwali', mlTitle: 'ദീപാവലി',
      greeting: 'Happy Diwali! · ഏവർക്കും ദീപാവലി ആശംസകൾ!',
      emoji: '✨', theme: 'diwali', isLunar: true, isIslamic: false,
      description: 'Festival of lights celebrating inner brightness, warmth, and shared family joy.',
      wishesTemplates: [
        'Happy Diwali to all members of our വേരും തളിരും family! May light and prosperity brighten every home.',
        'ഏവർക്കും പ്രകാശവും സന്തോഷവും നിറഞ്ഞ ദീപാവലി ആശംസകൾ!',
        'Wishing everyone a sparkling, safe, and joyous Diwali celebration with loved ones.'
      ],
      getDateForYear: makeMappedDate({ 2025: [10, 20], 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26] }, 10, 29)
    },
    {
      id: 'kerala_piravi', title: 'Kerala Piravi', shortTitle: 'Kerala Piravi', mlTitle: 'കേരളപ്പിറവി', category: 'Kerala',
      greeting: 'Happy Kerala Piravi! · ഏവർക്കും കേരളപ്പിറവി ആശംസകൾ!',
      emoji: '🌴', theme: 'onam', isLunar: false, isIslamic: false,
      description: 'Celebrating our shared Kerala heritage, language, and cultural roots.',
      wishesTemplates: [
        'ഏവർക്കും ഹൃദയം നിറഞ്ഞ കേരളപ്പിറവി ആശംസകൾ! നമ്മുടെ വേരുകളും സംസ്കാരവും എന്നും തളിർത്തുനിൽക്കട്ടെ.',
        'Happy Kerala Piravi to our family across Kerala and around the world!',
        'മലയാളത്തനിമയും കുടുംബബന്ധങ്ങളുടെ ഊഷ്മളതയും എന്നും നിലനിൽക്കട്ടെ. കേരളപ്പിറവി ആശംസകൾ!'
      ],
      getDateForYear: makeFixedDate(11, 1)
    },
    {
      id: 'independence_day', title: 'Independence Day', shortTitle: 'Independence Day', mlTitle: 'സ്വാതന്ത്ര്യ ദിനം', category: 'India',
      greeting: 'Happy Independence Day! · ഏവർക്കും സ്വാതന്ത്ര്യദിനാശംസകൾ!',
      emoji: '🇮🇳', theme: 'patriotic', isLunar: false, isIslamic: false,
      description: 'Honoring freedom, unity, and our nation’s heritage together as a family.',
      wishesTemplates: [
        'Happy Independence Day to everyone in our family! Wishing peace, pride, and progress for our nation.',
        'ഏവർക്കും സ്നേഹം നിറഞ്ഞ സ്വാതന്ത്ര്യദിനാശംസകൾ!',
        'Saluting our heritage and unity on Independence Day from all of us in the family tree.'
      ],
      getDateForYear: makeFixedDate(8, 15)
    },
    {
      id: 'republic_day', title: 'Republic Day', shortTitle: 'Republic Day', mlTitle: 'റിപ്പബ്ലിക് ദിനം', category: 'India',
      greeting: 'Happy Republic Day! · ഏവർക്കും റിപ്പബ്ലിക് ദിനാശംസകൾ!',
      emoji: '🇮🇳', theme: 'patriotic', isLunar: false, isIslamic: false,
      description: 'Celebrating constitutional unity, harmony, and shared civic values.',
      wishesTemplates: [
        'Happy Republic Day to all our family members near and far!',
        'ഏവർക്കും ഹൃദയം നിറഞ്ഞ റിപ്പബ്ലിക് ദിനാശംസകൾ!',
        'Wishing everyone peace, harmony, and pride on Republic Day.'
      ],
      getDateForYear: makeFixedDate(1, 26)
    }
  ];


  // Fixed-date India, Kerala and international observances. Movable lunar festivals
  // remain separately calculated above; these observances use the Gregorian calendar.
  function makeObservance(id, title, mlTitle, emoji, month, day, category) {
    return {
      id: id, title: title, shortTitle: title, mlTitle: mlTitle || title,
      greeting: title, emoji: emoji || '🌍', theme: 'festive',
      isLunar: false, isIslamic: false, category: category,
      description: title + ' — a day to learn, remember, and share awareness.',
      wishesTemplates: [title + ' · Best wishes to everyone.'],
      getDateForYear: makeFixedDate(month, day)
    };
  }
  COMMON_CELEBRATIONS.push.apply(COMMON_CELEBRATIONS, [
    // India
    ['national_youth_day','National Youth Day','ദേശീയ യുവജനദിനം','🇮🇳',1,12,'India'],
    ['army_day','Indian Army Day','കരസേനാ ദിനം','🇮🇳',1,15,'India'],
    ['national_voters_day','National Voters’ Day','ദേശീയ വോട്ടേഴ്‌സ് ദിനം','🇮🇳',1,25,'India'],
    ['national_science_day','National Science Day','ദേശീയ ശാസ്ത്രദിനം','🔬',2,28,'India'],
    ['ambedkar_jayanti','Ambedkar Jayanti','അംബേദ്കർ ജയന്തി','🇮🇳',4,14,'India'],
    ['labour_day','International Workers’ Day','തൊഴിലാളി ദിനം','🧑‍🏭',5,1,'India'],
    ['doctors_day_india','National Doctors’ Day (India)','ദേശീയ ഡോക്ടേഴ്‌സ് ദിനം','🩺',7,1,'India'],
    ['teachers_day_india','Teachers’ Day (India)','അധ്യാപക ദിനം','📚',9,5,'India'],
    ['gandhi_jayanti','Gandhi Jayanti','ഗാന്ധിജയന്തി','🇮🇳',10,2,'India'],
    ['childrens_day_india','Children’s Day (India)','ശിശുദിനം','🧒',11,14,'India'],
    ['constitution_day','Constitution Day (India)','ഭരണഘടനാ ദിനം','📜',11,26,'India'],
    ['math_day_india','National Mathematics Day','ദേശീയ ഗണിതശാസ്ത്ര ദിനം','➗',12,22,'India'],
    // Kerala
    ['mannam_jayanti','Mannam Jayanti','മന്നം ജയന്തി','🌴',1,2,'Kerala'],
    // International days and awareness observances (fixed Gregorian dates)
    ['braille_day','World Braille Day','ലോക ബ്രെയിൽ ദിനം','📖',1,4,'International'],
    ['education_day','International Day of Education','അന്താരാഷ്ട്ര വിദ്യാഭ്യാസ ദിനം','🎓',1,24,'International'],
    ['clean_energy_day','International Day of Clean Energy','ശുദ്ധ ഊർജ്ജ ദിനം','☀️',1,26,'International'],
    ['wetlands_day','World Wetlands Day','ലോക തണ്ണീർത്തട ദിനം','🦆',2,2,'International'],
    ['cancer_day','World Cancer Day','ലോക കാൻസർ ദിനം','🎗️',2,4,'Awareness'],
    ['women_girls_science','International Day of Women and Girls in Science','ശാസ്ത്രത്തിലെ വനിതകൾക്കും പെൺകുട്ടികൾക്കുമുള്ള ദിനം','🔬',2,11,'International'],
    ['radio_day','World Radio Day','ലോക റേഡിയോ ദിനം','📻',2,13,'International'],
    ['social_justice_day','World Day of Social Justice','ലോക സാമൂഹ്യനീതി ദിനം','⚖️',2,20,'International'],
    ['mother_language_day','International Mother Language Day','അന്താരാഷ്ട്ര മാതൃഭാഷാ ദിനം','🗣️',2,21,'International'],
    ['wildlife_day','World Wildlife Day','ലോക വന്യജീവി ദിനം','🐘',3,3,'Awareness'],
    ['womens_day','International Women’s Day','അന്താരാഷ്ട്ര വനിതാദിനം','🌷',3,8,'International'],
    ['happiness_day','International Day of Happiness','അന്താരാഷ്ട്ര സന്തോഷ ദിനം','😊',3,20,'International'],
    ['forests_day','International Day of Forests','അന്താരാഷ്ട്ര വനദിനം','🌳',3,21,'Awareness'],
    ['poetry_day','World Poetry Day','ലോക കവിതാദിനം','✍️',3,21,'International'],
    ['water_day','World Water Day','ലോക ജലദിനം','💧',3,22,'Awareness'],
    ['meteorological_day','World Meteorological Day','ലോക കാലാവസ്ഥാ ദിനം','🌦️',3,23,'International'],
    ['tuberculosis_day','World Tuberculosis Day','ലോക ക്ഷയരോഗ ദിനം','🩺',3,24,'Awareness'],
    ['autism_day','World Autism Awareness Day','ലോക ഓട്ടിസം ബോധവൽക്കരണ ദിനം','🧩',4,2,'Awareness'],
    ['health_day','World Health Day','ലോക ആരോഗ്യദിനം','❤️',4,7,'Awareness'],
    ['earth_day','International Mother Earth Day','ഭൗമദിനം','🌎',4,22,'Awareness'],
    ['book_day','World Book and Copyright Day','ലോക പുസ്തകദിനം','📚',4,23,'International'],
    ['malaria_day','World Malaria Day','ലോക മലേറിയ ദിനം','🦟',4,25,'Awareness'],
    ['jazz_day','International Jazz Day','അന്താരാഷ്ട്ര ജാസ് ദിനം','🎷',4,30,'International'],
    ['press_freedom_day','World Press Freedom Day','ലോക മാധ്യമസ്വാതന്ത്ര്യ ദിനം','📰',5,3,'International'],
    ['midwives_day','International Day of the Midwife','അന്താരാഷ്ട്ര മിഡ്‌വൈഫ് ദിനം','🩺',5,5,'Awareness'],
    ['families_day','International Day of Families','അന്താരാഷ്ട്ര കുടുംബദിനം','👨‍👩‍👧',5,15,'International'],
    ['bee_day','World Bee Day','ലോക തേനീച്ച ദിനം','🐝',5,20,'Awareness'],
    ['biodiversity_day','International Day for Biological Diversity','ജൈവവൈവിധ്യ ദിനം','🦋',5,22,'Awareness'],
    ['no_tobacco_day','World No Tobacco Day','ലോക പുകയില വിരുദ്ധ ദിനം','🚭',5,31,'Awareness'],
    ['parents_day','Global Day of Parents','ആഗോള മാതാപിതാക്കൾ ദിനം','👪',6,1,'International'],
    ['bicycle_day','World Bicycle Day','ലോക സൈക്കിൾ ദിനം','🚲',6,3,'International'],
    ['environment_day','World Environment Day','ലോക പരിസ്ഥിതി ദിനം','🌱',6,5,'Awareness'],
    ['food_safety_day','World Food Safety Day','ലോക ഭക്ഷ്യസുരക്ഷാ ദിനം','🥗',6,7,'Awareness'],
    ['oceans_day','World Oceans Day','ലോക സമുദ്രദിനം','🌊',6,8,'Awareness'],
    ['child_labour_day','World Day Against Child Labour','ബാലവേല വിരുദ്ധ ദിനം','🧒',6,12,'Awareness'],
    ['blood_donor_day','World Blood Donor Day','ലോക രക്തദാതാക്കളുടെ ദിനം','🩸',6,14,'Awareness'],
    ['desertification_day','World Day to Combat Desertification and Drought','മരുഭൂവൽക്കരണ വിരുദ്ധ ദിനം','🏜️',6,17,'Awareness'],
    ['refugee_day','World Refugee Day','ലോക അഭയാർത്ഥി ദിനം','🕊️',6,20,'International'],
    ['yoga_day','International Day of Yoga','അന്താരാഷ്ട്ര യോഗ ദിനം','🧘',6,21,'International'],
    ['friendship_day_un','International Day of Friendship','അന്താരാഷ്ട്ര സൗഹൃദ ദിനം','🤝',7,30,'International'],
    ['hepatitis_day','World Hepatitis Day','ലോക ഹെപ്പറ്റൈറ്റിസ് ദിനം','🩺',7,28,'Awareness'],
    ['indigenous_day','International Day of the World’s Indigenous Peoples','ലോക തദ്ദേശീയ ജനവിഭാഗങ്ങളുടെ ദിനം','🌏',8,9,'International'],
    ['literacy_day','International Literacy Day','അന്താരാഷ്ട്ര സാക്ഷരതാ ദിനം','📚',9,8,'International'],
    ['democracy_day','International Day of Democracy','അന്താരാഷ്ട്ര ജനാധിപത്യ ദിനം','🗳️',9,15,'International'],
    ['ozone_day','World Ozone Day','ലോക ഓസോൺ ദിനം','🌤️',9,16,'Awareness'],
    ['peace_day','International Day of Peace','അന്താരാഷ്ട്ര സമാധാന ദിനം','🕊️',9,21,'International'],
    ['tourism_day','World Tourism Day','ലോക വിനോദസഞ്ചാര ദിനം','🧳',9,27,'International'],
    ['older_persons_day','International Day of Older Persons','അന്താരാഷ്ട്ര വയോജന ദിനം','👵',10,1,'International'],
    ['nonviolence_day','International Day of Non-Violence','അഹിംസാ ദിനം','🕊️',10,2,'International'],
    ['animal_day','World Animal Day','ലോക മൃഗദിനം','🐾',10,4,'Awareness'],
    ['teachers_day_world','World Teachers’ Day','ലോക അധ്യാപക ദിനം','🍎',10,5,'International'],
    ['mental_health_day','World Mental Health Day','ലോക മാനസികാരോഗ്യ ദിനം','💚',10,10,'Awareness'],
    ['girl_child_day','International Day of the Girl Child','അന്താരാഷ്ട്ര ബാലികാദിനം','👧',10,11,'International'],
    ['food_day','World Food Day','ലോക ഭക്ഷ്യദിനം','🍎',10,16,'Awareness'],
    ['poverty_day','International Day for the Eradication of Poverty','ദാരിദ്ര്യ നിർമാർജന ദിനം','🤝',10,17,'International'],
    ['un_day','United Nations Day','ഐക്യരാഷ്ട്ര ദിനം','🌐',10,24,'International'],
    ['diabetes_day','World Diabetes Day','ലോക പ്രമേഹ ദിനം','🩺',11,14,'Awareness'],
    ['tolerance_day','International Day for Tolerance','അന്താരാഷ്ട്ര സഹിഷ്ണുതാ ദിനം','🤝',11,16,'International'],
    ['road_victims_day','World Day of Remembrance for Road Traffic Victims','റോഡ് അപകട ഇരകളുടെ സ്മരണാദിനം','🚦',11,15,'Awareness'],
    ['childrens_day_world','World Children’s Day','ലോക ശിശുദിനം','🧒',11,20,'International'],
    ['television_day','World Television Day','ലോക ടെലിവിഷൻ ദിനം','📺',11,21,'International'],
    ['violence_women_day','International Day for the Elimination of Violence against Women','സ്ത്രീകൾക്കെതിരായ അതിക്രമ നിർമാർജന ദിനം','🧡',11,25,'Awareness'],
    ['aids_day','World AIDS Day','ലോക എയ്ഡ്സ് ദിനം','🎗️',12,1,'Awareness'],
    ['disability_day','International Day of Persons with Disabilities','ഭിന്നശേഷിക്കാരുടെ അന്താരാഷ്ട്ര ദിനം','♿',12,3,'International'],
    ['volunteer_day','International Volunteer Day','അന്താരാഷ്ട്ര സന്നദ്ധസേവക ദിനം','🙌',12,5,'International'],
    ['soil_day','World Soil Day','ലോക മണ്ണ് ദിനം','🌱',12,5,'Awareness'],
    ['human_rights_day','Human Rights Day','മനുഷ്യാവകാശ ദിനം','⚖️',12,10,'International'],
    ['mountain_day','International Mountain Day','അന്താരാഷ്ട്ര പർവത ദിനം','⛰️',12,11,'International'],
    ['migrants_day','International Migrants Day','അന്താരാഷ്ട്ര കുടിയേറ്റ ദിനം','🌍',12,18,'International'],
    ['solidarity_day','International Human Solidarity Day','അന്താരാഷ്ട്ര ഐക്യദാർഢ്യ ദിനം','🤝',12,20,'International'],
    ['martyrs_day_india','Martyrs’ Day (India)','രക്തസാക്ഷി ദിനം','🇮🇳',1,30,'India'],
    ['national_tourism_day','National Tourism Day','ദേശീയ വിനോദസഞ്ചാര ദിനം','🧳',1,25,'India'],
    ['national_girl_child_day','National Girl Child Day','ദേശീയ ബാലികാദിനം','👧',1,24,'India'],
    ['panchayati_raj_day','National Panchayati Raj Day','ദേശീയ പഞ്ചായത്ത് രാജ് ദിനം','🏛️',4,24,'India'],
    ['national_technology_day','National Technology Day','ദേശീയ സാങ്കേതികവിദ്യാ ദിനം','💡',5,11,'India'],
    ['national_statistics_day','National Statistics Day','ദേശീയ സ്ഥിതിവിവരക്കണക്ക് ദിനം','📊',6,29,'India'],
    ['kargil_vijay_diwas','Kargil Vijay Diwas','കാർഗിൽ വിജയ് ദിവസ്','🇮🇳',7,26,'India'],
    ['national_handloom_day','National Handloom Day','ദേശീയ കൈത്തറി ദിനം','🧵',8,7,'India'],
    ['quit_india_day','Quit India Movement Day','ക്വിറ്റ് ഇന്ത്യ ദിനം','🇮🇳',8,9,'India'],
    ['sports_day_india','National Sports Day','ദേശീയ കായികദിനം','🏅',8,29,'India'],
    ['hindi_diwas','Hindi Diwas','ഹിന്ദി ദിനം','📚',9,14,'India'],
    ['engineers_day_india','Engineers’ Day (India)','എഞ്ചിനീയേഴ്‌സ് ദിനം','⚙️',9,15,'India'],
    ['national_unity_day','National Unity Day','ദേശീയ ഏകതാ ദിനം','🤝',10,31,'India'],
    ['national_education_day','National Education Day','ദേശീയ വിദ്യാഭ്യാസ ദിനം','🎓',11,11,'India'],
    ['mens_day','International Men’s Day','അന്താരാഷ്ട്ര പുരുഷദിനം','👨',11,19,'International'],
    ['navy_day_india','Indian Navy Day','നാവികസേനാ ദിനം','⚓',12,4,'India'],
    ['armed_forces_flag_day','Armed Forces Flag Day','സായുധസേനാ പതാക ദിനം','🇮🇳',12,7,'India'],
    ['vijay_diwas','Vijay Diwas','വിജയ് ദിവസ്','🇮🇳',12,16,'India'],
    ['kisan_diwas','National Farmers’ Day (Kisan Diwas)','കിസാൻ ദിവസ്','🌾',12,23,'India'],
    ['national_consumer_day','National Consumer Day','ദേശീയ ഉപഭോക്തൃ ദിനം','🛍️',12,24,'India'],
    ['good_governance_day','Good Governance Day','സദ്ഭരണ ദിനം','🏛️',12,25,'India'],
  ].map(function (x) { return makeObservance.apply(null, x); }));

  function sanitizePrefs(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { disabledIds: [], customDates: {}, islamicOffsetDays: 0 };
    }
    var disabledIds = Array.isArray(raw.disabledIds)
      ? Array.from(new Set(raw.disabledIds.map(String).filter(Boolean))).slice(0, 50)
      : [];
    var customDates = {};
    if (raw.customDates && typeof raw.customDates === 'object' && !Array.isArray(raw.customDates)) {
      Object.keys(raw.customDates).forEach(function (k) { var v = raw.customDates[k]; if (typeof v === 'string' && parseIsoDateNoon(v)) customDates[k] = v.trim(); });
    }
    var imageOverrides = {};
    if (raw.imageOverrides && typeof raw.imageOverrides === 'object' && !Array.isArray(raw.imageOverrides)) {
      Object.keys(raw.imageOverrides).slice(0, 300).forEach(function (k) {
        var v = raw.imageOverrides[k];
        if (/^[a-z0-9_:-]{1,80}$/i.test(k) && typeof v === 'string' && (v.indexOf('data:image/') === 0 || /^https:\/\//i.test(v)) && v.length <= 5500000) imageOverrides[k] = v;
      });
    }
    var off = Number(raw.islamicOffsetDays || 0);
    var islamicOffsetDays = Number.isFinite(off) ? Math.max(-3, Math.min(3, Math.round(off))) : 0;
    return { disabledIds: disabledIds, customDates: customDates, islamicOffsetDays: islamicOffsetDays, imageOverrides: imageOverrides };
  }

  function readLocalPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (raw) return sanitizePrefs(JSON.parse(raw));
      var legacy = localStorage.getItem(DISABLED_KEY);
      if (legacy) {
        var parsed = JSON.parse(legacy);
        if (Array.isArray(parsed)) return sanitizePrefs({ disabledIds: parsed });
      }
    } catch (e) { /* ignore */ }
    return { disabledIds: [], customDates: {}, islamicOffsetDays: 0 };
  }

  var currentPrefs = readLocalPrefs();
  var celListeners = [];
  var saveTimer = null;

  function persistPrefs(next, skipServerSave) {
    var clean = sanitizePrefs(next);
    currentPrefs = clean;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(clean));
      localStorage.setItem(DISABLED_KEY, JSON.stringify(clean.disabledIds));
    } catch (e) { /* ignore */ }
    celListeners.forEach(function (fn) { try { fn(clean); } catch (e) { } });
    if (!skipServerSave) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { savePrefsToServer(); }, 250);
    }
    return clean;
  }

  function savePrefsToServer() {
    return fetch('/api/smart/celebration-prefs', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(currentPrefs)
    }).catch(function () { return null; });
  }

  function syncPrefsFromServer() {
    return fetch('/api/smart/celebration-prefs', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && j.prefs) {
          persistPrefs(j.prefs, true);
          if (typeof window.renderUpcomingEvents === 'function') window.renderUpcomingEvents();
          if (typeof window.renderTomorrowEventNotice === 'function') window.renderTomorrowEventNotice();
          if (typeof window.ftRefreshTreeBanner === 'function') window.ftRefreshTreeBanner();
        }
        return currentPrefs;
      })
      .catch(function () { return currentPrefs; });
  }

  function getCelebrationDefById(id) {
    if (!id) return null;
    var cleanId = String(id).replace(/^celebration:/, '');
    return COMMON_CELEBRATIONS.find(function (c) { return c.id === cleanId; }) || null;
  }

  function resolveCelebrationDate(def, prefs, now) {
    prefs = prefs || currentPrefs;
    now = now || new Date();
    var year = now.getFullYear();
    var defaultDate = def.getDateForYear(year);
    if (dayDiff(defaultDate, now) < 0) defaultDate = def.getDateForYear(year + 1);
    if (def.isIslamic && prefs.islamicOffsetDays) defaultDate = addDays(defaultDate, prefs.islamicOffsetDays);
    var customIso = prefs.customDates[def.id];
    var parsedCustom = parseIsoDateNoon(customIso);
    if (parsedCustom && dayDiff(parsedCustom, now) >= 0) {
      return { date: parsedCustom, defaultDate: defaultDate, isCustomDate: true };
    }
    return { date: defaultDate, defaultDate: defaultDate, isCustomDate: false };
  }

  function getTodayHijriDateLabel(now) {
    now = now || new Date();
    try {
      var s1 = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
      if (s1) return s1;
    } catch (e) { /* fallback */ }
    try {
      return new Intl.DateTimeFormat('en-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
    } catch (e) { return ''; }
  }

  function getCommonCelebrationsUpcoming(now, includeDisabled) {
    now = now || new Date();
    var disabled = includeDisabled ? new Set() : new Set(currentPrefs.disabledIds);
    var items = [];
    COMMON_CELEBRATIONS.forEach(function (def) {
      if (disabled.has(def.id)) return;
      var res = resolveCelebrationDate(def, currentPrefs, now);
      var delta = dayDiff(res.date, now);
      items.push({
        id: 'celebration:' + def.id,
        celebrationId: def.id,
        name: def.title,
        shortTitle: def.shortTitle,
        mlTitle: def.mlTitle,
        date: res.date,
        defaultDate: res.defaultDate,
        days: delta,
        emoji: def.emoji,
        theme: def.theme,
        greeting: def.greeting,
        description: def.description,
        wishesTemplates: def.wishesTemplates,
        isIslamic: !!def.isIslamic,
        isLunar: !!(def.isLunar || def.isIslamic),
        isCustomDate: res.isCustomDate,
        hijriLabel: def.hijriLabel || ''
      });
    });
    items.sort(function (a, b) { return a.date.getTime() - b.date.getTime() || a.name.localeCompare(b.name); });
    return items;
  }

  function getTodayCelebrations(now) {
    return getCommonCelebrationsUpcoming(now || new Date(), false).filter(function (c) { return c.days === 0; });
  }

  function inferCelebrationMeta(title, category) {
    var text = (String(title || '') + ' ' + String(category || '')).toLowerCase();
    var map = [
      [/\b(onam|thiruvonam|athappookkalam|ഓണം|തിരുവോണം)\b/i, 'onam', 'onam', '🌼'],
      [/\b(christmas|xmas|x-mas|ക്രിസ്മസ്)\b/i, 'christmas', 'christmas', '🎄'],
      [/\b(vishu|വിഷു)\b/i, 'vishu', 'vishu', '🪔'],
      [/\b(bakrid|eid[- ]?al[- ]?adha|ബലിപെരുന്നാൾ)\b/i, 'eid_adha', 'eid', '🕌'],
      [/\b(laylat|qadr|ലൈലത്തുൽ)\b/i, 'laylat_al_qadr', 'eid', '✨'],
      [/\b(ramadan|ramzan|റമദാൻ|നോമ്പ്)\b/i, 'ramadan_start', 'eid', '☪️'],
      [/\b(milad|nabi|നബിദിനം)\b/i, 'milad_un_nabi', 'eid', '🕌'],
      [/\b(muharram|hijri|മുഹറം|ഹിജ്റ)\b/i, 'islamic_new_year', 'eid', '🌌'],
      [/\b(shab[- ]?e[- ]?barat|ബറാഅത്ത്)\b/i, 'shab_e_barat', 'eid', '🕯️'],
      [/\b(eid|perunnal|പെരുന്നാൾ)\b/i, 'eid_fitr', 'eid', '🌙'],
      [/\b(easter|ഈസ്റ്റർ)\b/i, 'easter', 'easter', '🕊️'],
      [/\b(diwali|deepavali|ദീപാവലി)\b/i, 'diwali', 'diwali', '✨'],
      [/\b(new\s*year|പുതുവത്സരം)\b/i, 'new_year', 'new_year', '🎆'],
      [/\b(kerala\s*piravi|കേരളപ്പിറവി)\b/i, 'kerala_piravi', 'onam', '🌴'],
      [/\b(republic\s*day|റിപ്പബ്ലിക്)\b/i, 'republic_day', 'patriotic', '🇮🇳'],
      [/\b(independence\s*day|സ്വാതന്ത്ര്യ)\b/i, 'independence_day', 'patriotic', '🇮🇳']
    ];
    for (var i = 0; i < map.length; i++) {
      if (map[i][0].test(text)) {
        return { isCelebration: true, celebrationDef: getCelebrationDefById(map[i][1]), theme: map[i][2], emoji: map[i][3] };
      }
    }
    return { isCelebration: category === 'Festival / Celebration', celebrationDef: null, theme: 'festive', emoji: '🎉' };
  }

  window.FTCelebrations = {
    COMMON_CELEBRATIONS: COMMON_CELEBRATIONS,
    getPrefs: function () {
      return { disabledIds: currentPrefs.disabledIds.slice(), customDates: Object.assign({}, currentPrefs.customDates), islamicOffsetDays: currentPrefs.islamicOffsetDays, imageOverrides: Object.assign({}, currentPrefs.imageOverrides || {}) };
    },
    applyPrefs: function (raw) { return persistPrefs(raw, false); },
    setCelebrationEnabled: function (id, enabled) {
      var next = new Set(currentPrefs.disabledIds);
      if (enabled) next.delete(id); else next.add(id);
      return persistPrefs(Object.assign({}, currentPrefs, { disabledIds: Array.from(next) }), false);
    },
    setCelebrationCustomDate: function (id, isoDate) {
      var nextCustom = Object.assign({}, currentPrefs.customDates);
      if (isoDate && parseIsoDateNoon(isoDate)) nextCustom[id] = isoDate.trim();
      else delete nextCustom[id];
      return persistPrefs(Object.assign({}, currentPrefs, { customDates: nextCustom }), false);
    },
    setCelebrationImage: function (id, imageData) {
      id = String(id || '').replace(/^celebration:/, '');
      if (!/^[a-z0-9_:-]{1,80}$/i.test(id)) return Promise.resolve(false);
      var nextImages = Object.assign({}, currentPrefs.imageOverrides || {});
      if (imageData) nextImages[id] = String(imageData); else delete nextImages[id];
      persistPrefs(Object.assign({}, currentPrefs, { imageOverrides: nextImages }), true);
      return savePrefsToServer().then(function (r) { return !!(r && r.ok); });
    },
    getCelebrationImage: function (id) {
      id = String(id || '').replace(/^celebration:/, '');
      return (currentPrefs.imageOverrides || {})[id] || '';
    },
    shiftCelebrationDateByDays: function (id, deltaDays) {
      var def = getCelebrationDefById(id);
      if (!def) return currentPrefs;
      var cur = resolveCelebrationDate(def, currentPrefs, new Date()).date;
      var shifted = addDays(cur, deltaDays);
      return this.setCelebrationCustomDate(id, toIsoDateString(shifted));
    },
    setIslamicMoonOffsetDays: function (offsetDays) {
      var clamped = Math.max(-3, Math.min(3, Math.round(Number(offsetDays) || 0)));
      return persistPrefs(Object.assign({}, currentPrefs, { islamicOffsetDays: clamped }), false);
    },
    getCelebrationDefById: getCelebrationDefById,
    resolveCelebrationDate: resolveCelebrationDate,
    getTodayHijriDateLabel: getTodayHijriDateLabel,
    getCommonCelebrationsUpcoming: getCommonCelebrationsUpcoming,
    getTodayCelebrations: getTodayCelebrations,
    inferCelebrationMeta: inferCelebrationMeta,
    toIsoDateString: toIsoDateString,
    syncFromServer: syncPrefsFromServer,
    saveToServer: savePrefsToServer,
    subscribe: function (fn) {
      celListeners.push(fn);
      return function () { celListeners = celListeners.filter(function (x) { return x !== fn; }); };
    }
  };
  setTimeout(syncPrefsFromServer, 200);

  /* ==========================================================================
     3. POLYPHONIC WEBAUDIO EVENT & FESTIVAL SYNTHESIZER
     ========================================================================== */
  var MUSIC_ENABLED_KEY = 'ourFamilyEventMusic';
  var BDAY_TUNE_KEY = 'ourFamilyBirthdayTune';
  var CEL_TUNE_KEY = 'ourFamilyCelebrationTune';

  var BIRTHDAY_TUNES = [
    { id: 'musicbox', label: 'Music Box Celesta', shortLabel: 'Music Box' },
    { id: 'piano', label: 'Grand Piano Wishes', shortLabel: 'Grand Piano' },
    { id: 'flute', label: 'Bamboo Flute (Bansuri)', shortLabel: 'Bamboo Flute' },
    { id: 'strings', label: 'Festive Strings & Chimes', shortLabel: 'Strings & Chimes' }
  ];
  var CELEBRATION_TUNES = [
    { id: 'auto', label: 'Auto (Matches Festival)', shortLabel: 'Festival Auto' },
    { id: 'christmas', label: 'Christmas Bells (Jingle Bells)', shortLabel: 'Xmas Bells' },
    { id: 'onam', label: 'Onam Kerala Flute (Mohanam)', shortLabel: 'Onam Flute' },
    { id: 'eid_nasheed', label: 'Islamic Oud & Flute (Hijaz)', shortLabel: 'Islamic Oud' },
    { id: 'new_year', label: 'New Year (Auld Lang Syne)', shortLabel: 'New Year' },
    { id: 'festive', label: 'Festive Chimes & Strings', shortLabel: 'Festive Chimes' }
  ];

  function buildHappyBirthdayNotes(leadVoice, accVoice, leadVol, accVol, opt) {
    opt = opt || {};
    var s = opt.tempoScale || 1;
    var notes = [
      { freq: 392.0, at: 0.0 * s, dur: 0.2 * s, vol: leadVol * 0.9, voice: leadVoice },
      { freq: 392.0, at: 0.21 * s, dur: 0.17 * s, vol: leadVol * 0.9, voice: leadVoice },
      { freq: 440.0, at: 0.4 * s, dur: 0.36 * s, vol: leadVol, voice: leadVoice },
      { freq: 392.0, at: 0.78 * s, dur: 0.36 * s, vol: leadVol, voice: leadVoice },
      { freq: 523.25, at: 1.16 * s, dur: 0.36 * s, vol: leadVol * 1.08, voice: leadVoice },
      { freq: 493.88, at: 1.54 * s, dur: 0.66 * s, vol: leadVol * 1.04, voice: leadVoice },
      { freq: 392.0, at: 2.26 * s, dur: 0.2 * s, vol: leadVol * 0.9, voice: leadVoice },
      { freq: 392.0, at: 2.47 * s, dur: 0.17 * s, vol: leadVol * 0.9, voice: leadVoice },
      { freq: 440.0, at: 2.66 * s, dur: 0.36 * s, vol: leadVol, voice: leadVoice },
      { freq: 392.0, at: 3.04 * s, dur: 0.36 * s, vol: leadVol, voice: leadVoice },
      { freq: 587.33, at: 3.42 * s, dur: 0.36 * s, vol: leadVol * 1.08, voice: leadVoice },
      { freq: 523.25, at: 3.8 * s, dur: 0.66 * s, vol: leadVol * 1.06, voice: leadVoice },
      { freq: 392.0, at: 4.52 * s, dur: 0.2 * s, vol: leadVol * 0.92, voice: leadVoice },
      { freq: 392.0, at: 4.73 * s, dur: 0.17 * s, vol: leadVol * 0.92, voice: leadVoice },
      { freq: 783.99, at: 4.92 * s, dur: 0.38 * s, vol: leadVol * 1.08, voice: leadVoice },
      { freq: 659.25, at: 5.32 * s, dur: 0.36 * s, vol: leadVol * 1.04, voice: leadVoice },
      { freq: 523.25, at: 5.7 * s, dur: 0.32 * s, vol: leadVol, voice: leadVoice },
      { freq: 493.88, at: 6.04 * s, dur: 0.32 * s, vol: leadVol * 0.96, voice: leadVoice },
      { freq: 440.0, at: 6.38 * s, dur: 0.54 * s, vol: leadVol, voice: leadVoice },
      { freq: 698.46, at: 6.98 * s, dur: 0.2 * s, vol: leadVol * 0.95, voice: leadVoice },
      { freq: 698.46, at: 7.19 * s, dur: 0.17 * s, vol: leadVol * 0.95, voice: leadVoice },
      { freq: 659.25, at: 7.38 * s, dur: 0.36 * s, vol: leadVol * 1.04, voice: leadVoice },
      { freq: 523.25, at: 7.76 * s, dur: 0.36 * s, vol: leadVol * 1.02, voice: leadVoice },
      { freq: 587.33, at: 8.14 * s, dur: 0.36 * s, vol: leadVol * 1.04, voice: leadVoice },
      { freq: 523.25, at: 8.52 * s, dur: 1.05 * s, vol: leadVol * 1.12, voice: leadVoice },
      { freq: 130.81, at: 0.4 * s, dur: 1.05 * s, vol: accVol, voice: accVoice },
      { freq: 196.0, at: 0.58 * s, dur: 0.65 * s, vol: accVol * 0.72, voice: accVoice },
      { freq: 261.63, at: 0.78 * s, dur: 0.6 * s, vol: accVol * 0.68, voice: accVoice },
      { freq: 196.0, at: 1.54 * s, dur: 0.9 * s, vol: accVol, voice: accVoice },
      { freq: 246.94, at: 1.72 * s, dur: 0.65 * s, vol: accVol * 0.72, voice: accVoice },
      { freq: 174.61, at: 2.66 * s, dur: 0.9 * s, vol: accVol * 0.88, voice: accVoice },
      { freq: 246.94, at: 2.9 * s, dur: 0.65 * s, vol: accVol * 0.68, voice: accVoice },
      { freq: 130.81, at: 3.8 * s, dur: 1.0 * s, vol: accVol, voice: accVoice },
      { freq: 164.81, at: 3.98 * s, dur: 0.65 * s, vol: accVol * 0.72, voice: accVoice },
      { freq: 196.0, at: 4.16 * s, dur: 0.55 * s, vol: accVol * 0.68, voice: accVoice },
      { freq: 130.81, at: 4.92 * s, dur: 0.9 * s, vol: accVol * 0.95, voice: accVoice },
      { freq: 233.08, at: 5.15 * s, dur: 0.65 * s, vol: accVol * 0.65, voice: accVoice },
      { freq: 174.61, at: 5.7 * s, dur: 1.1 * s, vol: accVol, voice: accVoice },
      { freq: 220.0, at: 6.04 * s, dur: 0.85 * s, vol: accVol * 0.75, voice: accVoice },
      { freq: 261.63, at: 6.38 * s, dur: 0.75 * s, vol: accVol * 0.72, voice: accVoice },
      { freq: 174.61, at: 7.38 * s, dur: 0.5 * s, vol: accVol * 0.82, voice: accVoice },
      { freq: 196.0, at: 7.76 * s, dur: 0.55 * s, vol: accVol * 0.9, voice: accVoice },
      { freq: 196.0, at: 8.14 * s, dur: 0.45 * s, vol: accVol * 0.92, voice: accVoice },
      { freq: 130.81, at: 8.52 * s, dur: 1.15 * s, vol: accVol * 1.05, voice: accVoice },
      { freq: 164.81, at: 8.56 * s, dur: 1.05 * s, vol: accVol * 0.75, voice: accVoice },
      { freq: 196.0, at: 8.6 * s, dur: 1.0 * s, vol: accVol * 0.7, voice: accVoice }
    ];
    if (opt.shimmerChimes) {
      notes.push(
        { freq: 1046.5, at: 1.54 * s, dur: 0.65, vol: 0.045, voice: 'chime' },
        { freq: 1046.5, at: 3.8 * s, dur: 0.7, vol: 0.05, voice: 'chime' },
        { freq: 1396.91, at: 6.38 * s, dur: 0.65, vol: 0.045, voice: 'chime' },
        { freq: 1046.5, at: 8.52 * s, dur: 1.1, vol: 0.06, voice: 'chime' },
        { freq: 1567.98, at: 8.62 * s, dur: 1.0, vol: 0.04, voice: 'chime' }
      );
    }
    if (opt.droneBass) {
      notes.push(
        { freq: 130.81, at: 0.0, dur: 9.2 * s, vol: 0.045, voice: 'strings' },
        { freq: 196.0, at: 0.0, dur: 9.2 * s, vol: 0.032, voice: 'strings' }
      );
    }
    return { totalSec: 9.65 * s, notes: notes };
  }

  var BIRTHDAY_MELODIES = {
    musicbox: buildHappyBirthdayNotes('celesta', 'harp', 0.16, 0.065, { tempoScale: 0.92, shimmerChimes: true }),
    piano: buildHappyBirthdayNotes('piano', 'piano', 0.17, 0.075, { tempoScale: 0.96 }),
    flute: buildHappyBirthdayNotes('flute', 'harp', 0.16, 0.05, { tempoScale: 1.0, droneBass: true }),
    strings: buildHappyBirthdayNotes('strings', 'harp', 0.15, 0.07, { tempoScale: 0.95, shimmerChimes: true })
  };

  var CELEBRATION_MELODIES = {
    christmas: {
      totalSec: 7.4,
      notes: [
        { freq: 659.25, at: 0.0, dur: 0.28, vol: 0.16, voice: 'celesta' }, { freq: 659.25, at: 0.3, dur: 0.28, vol: 0.16, voice: 'celesta' },
        { freq: 659.25, at: 0.6, dur: 0.56, vol: 0.17, voice: 'celesta' }, { freq: 130.81, at: 0.0, dur: 1.1, vol: 0.07, voice: 'piano' },
        { freq: 261.63, at: 0.0, dur: 1.0, vol: 0.055, voice: 'harp' },
        { freq: 659.25, at: 1.24, dur: 0.28, vol: 0.16, voice: 'celesta' }, { freq: 659.25, at: 1.54, dur: 0.28, vol: 0.16, voice: 'celesta' },
        { freq: 659.25, at: 1.84, dur: 0.56, vol: 0.17, voice: 'celesta' }, { freq: 130.81, at: 1.24, dur: 1.1, vol: 0.07, voice: 'piano' },
        { freq: 659.25, at: 2.48, dur: 0.28, vol: 0.16, voice: 'celesta' }, { freq: 783.99, at: 2.78, dur: 0.28, vol: 0.17, voice: 'celesta' },
        { freq: 523.25, at: 3.08, dur: 0.42, vol: 0.16, voice: 'celesta' }, { freq: 587.33, at: 3.52, dur: 0.2, vol: 0.15, voice: 'celesta' },
        { freq: 659.25, at: 3.74, dur: 0.85, vol: 0.18, voice: 'celesta' }, { freq: 1046.5, at: 3.74, dur: 0.75, vol: 0.05, voice: 'chime' },
        { freq: 196.0, at: 3.08, dur: 1.3, vol: 0.065, voice: 'piano' },
        { freq: 698.46, at: 4.68, dur: 0.26, vol: 0.16, voice: 'celesta' }, { freq: 698.46, at: 4.96, dur: 0.26, vol: 0.16, voice: 'celesta' },
        { freq: 698.46, at: 5.24, dur: 0.36, vol: 0.16, voice: 'celesta' }, { freq: 698.46, at: 5.62, dur: 0.2, vol: 0.15, voice: 'celesta' },
        { freq: 659.25, at: 5.84, dur: 0.26, vol: 0.16, voice: 'celesta' }, { freq: 659.25, at: 6.12, dur: 0.26, vol: 0.16, voice: 'celesta' },
        { freq: 783.99, at: 6.4, dur: 0.28, vol: 0.16, voice: 'celesta' }, { freq: 659.25, at: 6.7, dur: 0.24, vol: 0.15, voice: 'celesta' },
        { freq: 523.25, at: 6.96, dur: 0.8, vol: 0.18, voice: 'piano' }, { freq: 130.81, at: 6.96, dur: 0.8, vol: 0.08, voice: 'piano' },
        { freq: 1567.98, at: 6.96, dur: 0.85, vol: 0.05, voice: 'chime' }
      ]
    },
    onam: {
      totalSec: 6.4,
      notes: [
        { freq: 130.81, at: 0.0, dur: 6.1, vol: 0.048, voice: 'strings' }, { freq: 196.0, at: 0.0, dur: 6.1, vol: 0.032, voice: 'strings' },
        { freq: 523.25, at: 0.15, dur: 0.52, vol: 0.15, voice: 'flute' }, { freq: 587.33, at: 0.68, dur: 0.48, vol: 0.15, voice: 'flute' },
        { freq: 659.25, at: 1.18, dur: 0.65, vol: 0.16, voice: 'flute' }, { freq: 783.99, at: 1.86, dur: 0.72, vol: 0.16, voice: 'flute' },
        { freq: 880.0, at: 2.62, dur: 0.55, vol: 0.16, voice: 'flute' }, { freq: 1046.5, at: 3.2, dur: 0.78, vol: 0.17, voice: 'flute' },
        { freq: 880.0, at: 4.02, dur: 0.45, vol: 0.15, voice: 'flute' }, { freq: 783.99, at: 4.5, dur: 0.52, vol: 0.15, voice: 'flute' },
        { freq: 659.25, at: 5.04, dur: 0.48, vol: 0.14, voice: 'flute' }, { freq: 523.25, at: 5.54, dur: 0.85, vol: 0.16, voice: 'flute' },
        { freq: 261.63, at: 0.15, dur: 0.7, vol: 0.065, voice: 'harp' }, { freq: 329.63, at: 1.18, dur: 0.7, vol: 0.065, voice: 'harp' },
        { freq: 392.0, at: 1.86, dur: 0.8, vol: 0.065, voice: 'harp' }, { freq: 523.25, at: 3.2, dur: 0.9, vol: 0.065, voice: 'harp' },
        { freq: 1046.5, at: 5.54, dur: 0.85, vol: 0.045, voice: 'chime' }
      ]
    },
    new_year: {
      totalSec: 6.4,
      notes: [
        { freq: 261.63, at: 0.0, dur: 0.42, vol: 0.14, voice: 'piano' }, { freq: 349.23, at: 0.44, dur: 0.65, vol: 0.16, voice: 'piano' },
        { freq: 349.23, at: 1.12, dur: 0.34, vol: 0.15, voice: 'piano' }, { freq: 349.23, at: 1.48, dur: 0.48, vol: 0.16, voice: 'piano' },
        { freq: 440.0, at: 1.98, dur: 0.55, vol: 0.17, voice: 'piano' }, { freq: 392.0, at: 2.56, dur: 0.65, vol: 0.16, voice: 'piano' },
        { freq: 349.23, at: 3.24, dur: 0.34, vol: 0.15, voice: 'piano' }, { freq: 392.0, at: 3.6, dur: 0.48, vol: 0.16, voice: 'piano' },
        { freq: 440.0, at: 4.1, dur: 0.52, vol: 0.17, voice: 'piano' }, { freq: 349.23, at: 4.64, dur: 0.42, vol: 0.15, voice: 'piano' },
        { freq: 440.0, at: 5.08, dur: 0.42, vol: 0.16, voice: 'celesta' }, { freq: 523.25, at: 5.52, dur: 0.9, vol: 0.18, voice: 'celesta' },
        { freq: 174.61, at: 0.44, dur: 2.0, vol: 0.06, voice: 'strings' }, { freq: 196.0, at: 2.56, dur: 1.4, vol: 0.055, voice: 'strings' },
        { freq: 174.61, at: 4.64, dur: 1.6, vol: 0.065, voice: 'strings' }, { freq: 1046.5, at: 5.52, dur: 0.9, vol: 0.055, voice: 'chime' }
      ]
    },
    eid_nasheed: {
      totalSec: 6.8,
      notes: [
        { freq: 146.83, at: 0.0, dur: 6.4, vol: 0.048, voice: 'strings' }, { freq: 220.0, at: 0.0, dur: 6.4, vol: 0.032, voice: 'strings' },
        { freq: 293.66, at: 0.05, dur: 0.55, vol: 0.13, voice: 'harp' }, { freq: 440.0, at: 0.3, dur: 0.5, vol: 0.12, voice: 'harp' },
        { freq: 369.99, at: 0.65, dur: 0.55, vol: 0.12, voice: 'harp' },
        { freq: 587.33, at: 0.25, dur: 0.55, vol: 0.14, voice: 'flute' }, { freq: 622.25, at: 0.85, dur: 0.45, vol: 0.14, voice: 'flute' },
        { freq: 739.99, at: 1.35, dur: 0.65, vol: 0.16, voice: 'flute' }, { freq: 783.99, at: 2.05, dur: 0.55, vol: 0.15, voice: 'flute' },
        { freq: 880.0, at: 2.65, dur: 0.8, vol: 0.16, voice: 'flute' }, { freq: 783.99, at: 3.5, dur: 0.48, vol: 0.15, voice: 'flute' },
        { freq: 739.99, at: 4.02, dur: 0.52, vol: 0.15, voice: 'flute' }, { freq: 622.25, at: 4.58, dur: 0.48, vol: 0.14, voice: 'flute' },
        { freq: 587.33, at: 5.1, dur: 1.15, vol: 0.16, voice: 'flute' },
        { freq: 440.0, at: 2.65, dur: 0.7, vol: 0.09, voice: 'harp' }, { freq: 369.99, at: 4.02, dur: 0.65, vol: 0.09, voice: 'harp' },
        { freq: 293.66, at: 5.1, dur: 1.15, vol: 0.12, voice: 'harp' }, { freq: 1174.66, at: 5.15, dur: 1.1, vol: 0.045, voice: 'chime' }
      ]
    },
    festive: {
      totalSec: 5.4,
      notes: [
        { freq: 261.63, at: 0.0, dur: 1.8, vol: 0.065, voice: 'strings' }, { freq: 392.0, at: 0.0, dur: 1.8, vol: 0.045, voice: 'strings' },
        { freq: 523.25, at: 0.12, dur: 0.45, vol: 0.15, voice: 'celesta' }, { freq: 587.33, at: 0.5, dur: 0.45, vol: 0.15, voice: 'celesta' },
        { freq: 659.25, at: 0.9, dur: 0.55, vol: 0.16, voice: 'celesta' }, { freq: 783.99, at: 1.4, dur: 0.65, vol: 0.17, voice: 'piano' },
        { freq: 659.25, at: 2.05, dur: 0.45, vol: 0.15, voice: 'harp' }, { freq: 783.99, at: 2.48, dur: 0.45, vol: 0.16, voice: 'celesta' },
        { freq: 880.0, at: 2.94, dur: 0.55, vol: 0.16, voice: 'celesta' }, { freq: 1046.5, at: 3.5, dur: 1.1, vol: 0.17, voice: 'celesta' },
        { freq: 523.25, at: 3.5, dur: 1.2, vol: 0.09, voice: 'piano' }, { freq: 1567.98, at: 3.55, dur: 1.0, vol: 0.05, voice: 'chime' },
        { freq: 261.63, at: 3.5, dur: 1.5, vol: 0.075, voice: 'harp' }
      ]
    }
  };

  var OCCASION_MELODIES = {
    wedding: {
      totalSec: 4.8,
      notes: [
        { freq: 261.63, at: 0.0, dur: 1.5, vol: 0.085, voice: 'harp' }, { freq: 329.63, at: 0.18, dur: 0.6, vol: 0.12, voice: 'harp' },
        { freq: 392.0, at: 0.42, dur: 0.6, vol: 0.12, voice: 'harp' }, { freq: 493.88, at: 0.68, dur: 0.7, vol: 0.13, voice: 'celesta' },
        { freq: 587.33, at: 1.0, dur: 0.7, vol: 0.13, voice: 'celesta' }, { freq: 523.25, at: 1.4, dur: 0.9, vol: 0.15, voice: 'piano' },
        { freq: 440.0, at: 2.25, dur: 0.6, vol: 0.12, voice: 'harp' }, { freq: 349.23, at: 2.55, dur: 0.6, vol: 0.11, voice: 'harp' },
        { freq: 392.0, at: 2.9, dur: 0.65, vol: 0.13, voice: 'celesta' }, { freq: 659.25, at: 3.3, dur: 0.65, vol: 0.12, voice: 'chime' },
        { freq: 523.25, at: 3.75, dur: 0.95, vol: 0.15, voice: 'piano' }
      ]
    },
    engagement: {
      totalSec: 4.5,
      notes: [
        { freq: 329.63, at: 0.0, dur: 0.8, vol: 0.12, voice: 'harp' }, { freq: 392.0, at: 0.35, dur: 0.7, vol: 0.13, voice: 'harp' },
        { freq: 523.25, at: 0.75, dur: 0.8, vol: 0.14, voice: 'celesta' }, { freq: 587.33, at: 1.35, dur: 0.75, vol: 0.14, voice: 'celesta' },
        { freq: 659.25, at: 2.0, dur: 0.85, vol: 0.15, voice: 'piano' }, { freq: 523.25, at: 2.85, dur: 1.2, vol: 0.15, voice: 'celesta' }
      ]
    },
    custom: {
      totalSec: 4.0,
      notes: [
        { freq: 261.63, at: 0.0, dur: 0.55, vol: 0.12, voice: 'piano' }, { freq: 329.63, at: 0.35, dur: 0.55, vol: 0.13, voice: 'piano' },
        { freq: 392.0, at: 0.7, dur: 0.55, vol: 0.14, voice: 'piano' }, { freq: 440.0, at: 1.1, dur: 0.65, vol: 0.14, voice: 'celesta' },
        { freq: 392.0, at: 1.65, dur: 0.55, vol: 0.13, voice: 'piano' }, { freq: 329.63, at: 2.15, dur: 0.55, vol: 0.13, voice: 'piano' },
        { freq: 523.25, at: 2.65, dur: 1.15, vol: 0.16, voice: 'celesta' }
      ]
    }
  };

  function resolveCelebrationTuneFromTheme(theme, overrideTune) {
    if (overrideTune && overrideTune !== 'auto') return overrideTune;
    if (theme === 'christmas') return 'christmas';
    if (theme === 'onam' || theme === 'vishu') return 'onam';
    if (theme === 'eid') return 'eid_nasheed';
    if (theme === 'new_year') return 'new_year';
    return 'festive';
  }

  var audioCtx = null, activeMaster = null, activeNodes = [], activeOscs = [], activeEndTimer = null, activeLoop = false, lastPlayArgs = null;
  var musicListeners = [];
  var musicState = {
    enabled: (function () { try { return localStorage.getItem(MUSIC_ENABLED_KEY) !== 'false' && localStorage.getItem('ftSoundMuted') !== '1'; } catch (e) { return true; } })(),
    playingId: null,
    playingKind: null,
    birthdayTuneId: (function () { try { var v = localStorage.getItem(BDAY_TUNE_KEY); return ['musicbox', 'piano', 'flute', 'strings'].indexOf(v) >= 0 ? v : 'musicbox'; } catch (e) { return 'musicbox'; } })(),
    celebrationTuneId: (function () { try { var v = localStorage.getItem(CEL_TUNE_KEY); return ['auto', 'christmas', 'onam', 'eid_nasheed', 'new_year', 'festive'].indexOf(v) >= 0 ? v : 'auto'; } catch (e) { return 'auto'; } })()
  };
  function emitMusic() {
    musicListeners.forEach(function (fn) { try { fn(Object.assign({}, musicState)); } catch (e) { } });
  }
  function getAudioCtx() {
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) { try { audioCtx = new Ctor(); } catch (e) { return null; } }
    return audioCtx;
  }
  function stopMusic() {
    activeLoop = false;
    clearTimeout(activeEndTimer);
    activeEndTimer = null;
    var oscs = activeOscs.slice(); activeOscs = [];
    var nodes = activeNodes.slice(); activeNodes = [];
    var master = activeMaster; activeMaster = null;
    if (master && audioCtx) {
      try {
        var now = audioCtx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      } catch (e) { }
    }
    oscs.forEach(function (o) { try { o.stop((audioCtx ? audioCtx.currentTime : 0) + 0.09); } catch (e) { } });
    setTimeout(function () {
      nodes.forEach(function (n) { try { n.disconnect(); } catch (e) { } });
    }, 140);
    if (musicState.playingId !== null || musicState.playingKind !== null) {
      musicState.playingId = null; musicState.playingKind = null;
    }
    emitMusic();
  }
  function scheduleNote(ctx, dest, note, baseTime, scheduled) {
    var start = baseTime + note.at, end = start + note.dur, peak = note.vol || 0.14, voice = note.voice || 'celesta';
    var osc = ctx.createOscillator(), env = ctx.createGain();
    var attack = 0.02, overtoneRatio = 2, overtoneGainRatio = 0.18;
    if (voice === 'celesta') { osc.type = 'sine'; attack = 0.01; overtoneGainRatio = 0.24; }
    else if (voice === 'piano') { osc.type = 'triangle'; attack = 0.012; overtoneGainRatio = 0.28; }
    else if (voice === 'flute') {
      osc.type = 'sine'; attack = 0.08; overtoneGainRatio = 0.12;
      var vib = ctx.createOscillator(), vibG = ctx.createGain();
      vib.type = 'sine'; vib.frequency.setValueAtTime(5.2, start); vibG.gain.setValueAtTime(3.2, start);
      vib.connect(vibG); vibG.connect(osc.frequency); vib.start(start); vib.stop(end + 0.06); scheduled.push(vib);
    } else if (voice === 'strings') {
      osc.type = 'sawtooth'; attack = Math.min(0.16, note.dur * 0.28); overtoneRatio = 1.004; overtoneGainRatio = 0.72;
    } else if (voice === 'harp') { osc.type = 'triangle'; attack = 0.015; overtoneGainRatio = 0.12; }
    else if (voice === 'chime') { osc.type = 'sine'; attack = 0.008; overtoneRatio = 3; overtoneGainRatio = 0.22; }
    osc.frequency.setValueAtTime(note.freq, start);
    var out = env;
    if (voice === 'strings') {
      var sf = ctx.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.setValueAtTime(1450, start); env.connect(sf); out = sf;
    }
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(env); out.connect(dest); osc.start(start); osc.stop(end + 0.06); scheduled.push(osc);
    if (overtoneGainRatio > 0) {
      var ov = ctx.createOscillator(), ovEnv = ctx.createGain();
      ov.type = voice === 'strings' ? 'triangle' : 'sine';
      ov.frequency.setValueAtTime(note.freq * overtoneRatio, start);
      ovEnv.gain.setValueAtTime(0.0001, start);
      ovEnv.gain.linearRampToValueAtTime(peak * overtoneGainRatio, start + attack);
      ovEnv.gain.exponentialRampToValueAtTime(0.0001, end);
      ov.connect(ovEnv); ovEnv.connect(voice === 'strings' ? out : dest); ov.start(start); ov.stop(end + 0.06); scheduled.push(ov);
    }
  }
  async function playMusic(kind, eventId, opts) {
    opts = opts || {};
    if (kind === 'death' && !opts.allowMemorial) return false;
    if (opts.forceEnable) {
      musicState.enabled = true;
      try { localStorage.setItem(MUSIC_ENABLED_KEY, 'true'); localStorage.setItem('ftSoundMuted', '0'); } catch (e) { }
    }
    if (!musicState.enabled && !opts.forceEnable) return false;
    var ctx = getAudioCtx();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch (e) { return false; }
    }
    if (ctx.state !== 'running') return false;
    stopMusic();
    var chosenBday = opts.tuneId || musicState.birthdayTuneId;
    var chosenCel = opts.celebrationTuneId || musicState.celebrationTuneId;
    var resolvedCel = resolveCelebrationTuneFromTheme(opts.celebrationTheme, chosenCel);
    var spec = kind === 'birthday'
      ? (BIRTHDAY_MELODIES[chosenBday] || BIRTHDAY_MELODIES.musicbox)
      : kind === 'celebration'
        ? (CELEBRATION_MELODIES[resolvedCel] || CELEBRATION_MELODIES.festive)
        : (OCCASION_MELODIES[kind] || OCCASION_MELODIES.custom);

    var master = ctx.createGain(); master.gain.setValueAtTime(0.88, ctx.currentTime);
    var warmth = ctx.createBiquadFilter(); warmth.type = 'lowpass'; warmth.frequency.setValueAtTime(3200, ctx.currentTime);
    var delay = ctx.createDelay(1.0); delay.delayTime.setValueAtTime(0.18, ctx.currentTime);
    var fb = ctx.createGain(); fb.gain.setValueAtTime(0.2, ctx.currentTime);
    var wet = ctx.createGain(); wet.gain.setValueAtTime(0.22, ctx.currentTime);
    warmth.connect(master); warmth.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master); master.connect(ctx.destination);
    if (opts.captureDestination) master.connect(opts.captureDestination);
    activeMaster = master; activeNodes = [warmth, delay, fb, wet, master];
    var baseTime = ctx.currentTime + 0.04, scheduled = [];
    spec.notes.forEach(function (n) { scheduleNote(ctx, warmth, n, baseTime, scheduled); });
    activeOscs = scheduled;
    musicState.playingId = eventId; musicState.playingKind = kind; musicState.birthdayTuneId = chosenBday;
    activeLoop = !!opts.loop;
    lastPlayArgs = { kind: kind, eventId: eventId, opts: opts };
    emitMusic();
    activeEndTimer = setTimeout(function () {
      if (activeLoop && musicState.playingId === eventId) {
        playMusic(lastPlayArgs.kind, lastPlayArgs.eventId, lastPlayArgs.opts);
      } else if (musicState.playingId === eventId) {
        stopMusic();
      }
    }, Math.round((spec.totalSec + (opts.loop ? 0.9 : 0.45)) * 1000));
    return true;
  }

  window.FTMusic = {
    BIRTHDAY_TUNES: BIRTHDAY_TUNES,
    CELEBRATION_TUNES: CELEBRATION_TUNES,
    resolveCelebrationTuneFromTheme: resolveCelebrationTuneFromTheme,
    play: playMusic,
    stop: stopMusic,
    createCaptureStream: async function (kind, eventId, theme) {
      var ctx = getAudioCtx();
      if (!ctx || !ctx.createMediaStreamDestination) throw new Error('Audio recording is not supported in this browser.');
      if (ctx.state === 'suspended') await ctx.resume();
      var destination = ctx.createMediaStreamDestination();
      var state = musicState;
      var opts = { forceEnable: true, loop: true, celebrationTheme: theme || '', captureDestination: destination };
      if (kind === 'birthday') opts.tuneId = state.birthdayTuneId;
      else opts.celebrationTuneId = state.celebrationTuneId;
      var ok = await playMusic(kind, eventId || 'greeting-card-video', opts);
      if (!ok) { destination.stream.getTracks().forEach(function(t){t.stop();}); throw new Error('Could not start the selected melody.'); }
      return destination.stream;
    },
    getState: function () { return Object.assign({}, musicState, { playing: musicState.playingId !== null }); },
    setEnabled: function (en) {
      musicState.enabled = !!en;
      try {
        localStorage.setItem(MUSIC_ENABLED_KEY, String(!!en));
        localStorage.setItem('ftSoundMuted', en ? '0' : '1');
      } catch (e) { }
      if (!en) stopMusic(); else emitMusic();
    },
    setBirthdayTune: function (tuneId, opts) {
      musicState.birthdayTuneId = tuneId;
      try { localStorage.setItem(BDAY_TUNE_KEY, tuneId); } catch (e) { }
      emitMusic();
      if (opts && opts.previewEventId) return playMusic('birthday', opts.previewEventId, Object.assign({ forceEnable: true, tuneId: tuneId }, opts));
    },
    setCelebrationTune: function (tuneId, opts) {
      musicState.celebrationTuneId = tuneId;
      try { localStorage.setItem(CEL_TUNE_KEY, tuneId); } catch (e) { }
      emitMusic();
      if (opts && opts.previewEventId) return playMusic('celebration', opts.previewEventId, Object.assign({ forceEnable: true, celebrationTuneId: tuneId }, opts));
    },
    subscribe: function (fn) {
      musicListeners.push(fn);
      return function () { musicListeners = musicListeners.filter(function (x) { return x !== fn; }); };
    }
  };

  /* ==========================================================================
     4. 1080x1350 CANVAS PNG GREETING CARD GENERATOR
     ========================================================================== */
  function getCardPalette(kind, theme) {
    if (kind === 'death') {
      return { bgStart: '#1F1810', bgEnd: '#0E0B07', accent: '#F59E0B', accentSoft: 'rgba(245,158,11,0.16)', textPrimary: '#FEF3C7', textMuted: '#D6C39A', badgeBg: 'rgba(245,158,11,0.22)', badgeText: '#FDE68A', motif: 'candle' };
    }
    if (kind === 'wedding' || kind === 'engagement') {
      return { bgStart: '#3A1124', bgEnd: '#190810', accent: '#F9A8D4', accentSoft: 'rgba(249,168,212,0.16)', textPrimary: '#FFF1F2', textMuted: '#F3C6D6', badgeBg: 'rgba(249,168,212,0.2)', badgeText: '#FBCFE8', motif: 'heart' };
    }
    if (theme === 'eid') {
      return { bgStart: '#0D3B2A', bgEnd: '#061A12', accent: '#E8C55B', accentSoft: 'rgba(232,197,91,0.16)', textPrimary: '#FAF4DF', textMuted: '#B8D8C6', badgeBg: 'rgba(232,197,91,0.2)', badgeText: '#FCE394', motif: 'crescent' };
    }
    if (theme === 'christmas') {
      return { bgStart: '#5C1414', bgEnd: '#142E1E', accent: '#F3D27A', accentSoft: 'rgba(243,210,122,0.16)', textPrimary: '#FFFDF7', textMuted: '#E4D7C5', badgeBg: 'rgba(243,210,122,0.22)', badgeText: '#FCE394', motif: 'star' };
    }
    if (theme === 'onam' || theme === 'vishu') {
      return { bgStart: '#144D2D', bgEnd: '#0A2616', accent: '#F5C451', accentSoft: 'rgba(245,196,81,0.18)', textPrimary: '#FFFDF2', textMuted: '#D6E6C9', badgeBg: 'rgba(245,196,81,0.22)', badgeText: '#FDE68A', motif: 'floral' };
    }
    if (theme === 'new_year' || theme === 'diwali') {
      return { bgStart: '#1A1C42', bgEnd: '#0A0D24', accent: '#F7C948', accentSoft: 'rgba(247,201,72,0.18)', textPrimary: '#FFFBEB', textMuted: '#C7D2FE', badgeBg: 'rgba(247,201,72,0.22)', badgeText: '#FDE68A', motif: 'sparkles' };
    }
    if (theme === 'patriotic') {
      return { bgStart: '#173E2A', bgEnd: '#0B1D14', accent: '#F4A236', accentSoft: 'rgba(244,162,54,0.18)', textPrimary: '#FFFDF8', textMuted: '#D5E5D8', badgeBg: 'rgba(244,162,54,0.22)', badgeText: '#FDE68A', motif: 'sparkles' };
    }
    if (theme === 'sports') return { bgStart:'#123B65', bgEnd:'#07182D', accent:'#F4C95D', accentSoft:'rgba(244,201,93,.18)', textPrimary:'#F4FAFF', textMuted:'#BBD3E8', badgeBg:'rgba(244,201,93,.2)', badgeText:'#FFE7A3', motif:'sports' };
    if (theme === 'environment') return { bgStart:'#145B3B', bgEnd:'#062719', accent:'#9EDB75', accentSoft:'rgba(158,219,117,.18)', textPrimary:'#F3FFF0', textMuted:'#C5E5C0', badgeBg:'rgba(158,219,117,.2)', badgeText:'#DFFFC8', motif:'leaf' };
    if (theme === 'education' || theme === 'reading' || theme === 'startup') return { bgStart:'#263A72', bgEnd:'#101A3A', accent:'#F5CE70', accentSoft:'rgba(245,206,112,.18)', textPrimary:'#FFFDF4', textMuted:'#CBD4F1', badgeBg:'rgba(245,206,112,.2)', badgeText:'#FFE9A8', motif:'book' };
    if (theme === 'music' || theme === 'photography') return { bgStart:'#4B236A', bgEnd:'#1B1030', accent:'#E9B7FF', accentSoft:'rgba(233,183,255,.18)', textPrimary:'#FFF8FF', textMuted:'#DCC7E8', badgeBg:'rgba(233,183,255,.2)', badgeText:'#F6DFFF', motif:'creative' };
    if (theme === 'food') return { bgStart:'#71351D', bgEnd:'#2C160E', accent:'#FFC66D', accentSoft:'rgba(255,198,109,.18)', textPrimary:'#FFF8EC', textMuted:'#F0D1B2', badgeBg:'rgba(255,198,109,.2)', badgeText:'#FFE0A8', motif:'food' };
    if (theme === 'heart' || theme === 'family') return { bgStart:'#702B48', bgEnd:'#2A1020', accent:'#FFB4C8', accentSoft:'rgba(255,180,200,.18)', textPrimary:'#FFF5F7', textMuted:'#F0C9D5', badgeBg:'rgba(255,180,200,.2)', badgeText:'#FFDCE5', motif:'heart' };
    if (theme === 'kerala') return { bgStart:'#14543A', bgEnd:'#09251A', accent:'#F4D06F', accentSoft:'rgba(244,208,111,.18)', textPrimary:'#FFFDF3', textMuted:'#D1E7D6', badgeBg:'rgba(244,208,111,.2)', badgeText:'#FFE9A8', motif:'kerala' };
    if (theme === 'national') return { bgStart:'#17442F', bgEnd:'#102A45', accent:'#F2B34B', accentSoft:'rgba(242,179,75,.18)', textPrimary:'#FFFDF8', textMuted:'#D5E5E1', badgeBg:'rgba(242,179,75,.2)', badgeText:'#FFE0A1', motif:'flag' };
    return { bgStart: '#124027', bgEnd: '#081D12', accent: '#DFB64D', accentSoft: 'rgba(223,182,77,0.16)', textPrimary: '#FAF7EA', textMuted: '#C3DBC8', badgeBg: 'rgba(223,182,77,0.22)', badgeText: '#FCE394', motif: 'sparkles' };
  }

  function rrPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
    var paras = String(text || '').trim().split(/\n+/), lines = [];
    for (var p = 0; p < paras.length; p++) {
      var words = paras[p].trim().split(/\s+/).filter(Boolean);
      if (!words.length) continue;
      var cur = words[0];
      for (var i = 1; i < words.length; i++) {
        var cand = cur + ' ' + words[i];
        if (ctx.measureText(cand).width <= maxWidth) cur = cand;
        else { lines.push(cur); cur = words[i]; if (lines.length >= maxLines) break; }
      }
      if (lines.length < maxLines && cur) lines.push(cur);
      if (lines.length >= maxLines) break;
    }
    return lines.slice(0, maxLines);
  }

  function renderGreetingCardPng(params) {
    return new Promise(function (resolve, reject) {
      var ev = params.event || {}, message = params.message || '', senderName = params.senderName || '';
      var w = 1080, h = 1350;
      var canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Could not initialize greeting card canvas.'));

      var kind = params.cardKind || ev.kind || 'celebration';
      var palette = getCardPalette(kind, ev.celebrationTheme || ev.theme);
      var grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, palette.bgStart); grad.addColorStop(1, palette.bgEnd);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

      var orb1 = ctx.createRadialGradient(w * 0.85, h * 0.14, 10, w * 0.85, h * 0.14, 340);
      orb1.addColorStop(0, palette.accentSoft); orb1.addColorStop(1, 'transparent');
      ctx.fillStyle = orb1; ctx.fillRect(0, 0, w, h);
      var orb2 = ctx.createRadialGradient(w * 0.14, h * 0.86, 10, w * 0.14, h * 0.86, 320);
      orb2.addColorStop(0, palette.accentSoft); orb2.addColorStop(1, 'transparent');
      ctx.fillStyle = orb2; ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = palette.accent; ctx.globalAlpha = 0.45; ctx.lineWidth = 3;
      rrPath(ctx, 36, 36, w - 72, h - 72, 28); ctx.stroke();
      ctx.globalAlpha = 0.22; ctx.lineWidth = 1.5;
      rrPath(ctx, 50, 50, w - 100, h - 100, 20); ctx.stroke(); ctx.globalAlpha = 1;

      ctx.fillStyle = palette.accent;
      [[130, 150, 4], [940, 175, 5], [200, 260, 2.5], [870, 290, 3], [160, 1070, 3], [910, 1040, 4]].forEach(function (st) {
        ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(st[0], st[1], st[2], 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      if (palette.motif === 'crescent') {
        ctx.save();
        ctx.globalAlpha = 0.25; ctx.fillStyle = palette.accent; ctx.beginPath(); ctx.arc(w - 135, 145, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = palette.bgStart; ctx.beginPath(); ctx.arc(w - 118, 136, 36, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (palette.motif === 'leaf' || palette.motif === 'kerala') {
        ctx.save(); ctx.globalAlpha = .22; ctx.strokeStyle = palette.accent; ctx.lineWidth = 10;
        for (var li=0; li<4; li++) { ctx.beginPath(); ctx.moveTo(80+li*20, 300+li*15); ctx.quadraticCurveTo(170+li*12, 160+li*10, 260+li*18, 235+li*12); ctx.stroke(); }
        ctx.restore();
      } else if (palette.motif === 'sports') {
        ctx.save(); ctx.globalAlpha=.20; ctx.strokeStyle=palette.accent; ctx.lineWidth=9;
        ctx.beginPath(); ctx.arc(w-155, 230, 76, 0, Math.PI*2); ctx.stroke();
        ctx.beginPath(); ctx.arc(w-155, 230, 24, 0, Math.PI*2); ctx.stroke();
        for(var si=0;si<5;si++){var sa=si*Math.PI*2/5;ctx.beginPath();ctx.moveTo(w-155,230);ctx.lineTo(w-155+Math.cos(sa)*72,230+Math.sin(sa)*72);ctx.stroke();}
        ctx.restore();
      } else if (palette.motif === 'book') {
        ctx.save(); ctx.globalAlpha=.20; ctx.strokeStyle=palette.accent; ctx.lineWidth=10; ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(w-255,185);ctx.quadraticCurveTo(w-160,145,w-155,250);ctx.quadraticCurveTo(w-150,145,w-55,185);ctx.lineTo(w-55,280);ctx.quadraticCurveTo(w-155,245,w-155,310);ctx.quadraticCurveTo(w-160,245,w-255,280);ctx.closePath();ctx.stroke();ctx.restore();
      } else if (palette.motif === 'heart') {
        ctx.save();ctx.globalAlpha=.20;ctx.strokeStyle=palette.accent;ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(w-155,300);ctx.bezierCurveTo(w-310,205,w-245,100,w-155,190);ctx.bezierCurveTo(w-65,100,w,205,w-155,300);ctx.stroke();ctx.restore();
      } else if (palette.motif === 'creative') {
        ctx.save();ctx.globalAlpha=.20;ctx.strokeStyle=palette.accent;ctx.lineWidth=9;
        ctx.beginPath();ctx.arc(w-155,225,62,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(w-155,225,27,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.moveTo(w-250,315);ctx.lineTo(w-60,315);ctx.stroke();ctx.restore();
      } else if (palette.motif === 'food') {
        ctx.save();ctx.globalAlpha=.20;ctx.strokeStyle=palette.accent;ctx.lineWidth=10;
        ctx.beginPath();ctx.arc(w-155,230,65,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(w-155,165);ctx.quadraticCurveTo(w-130,110,w-95,135);ctx.stroke();ctx.restore();
      } else if (palette.motif === 'flag') {
        ctx.save();ctx.globalAlpha=.18;ctx.fillStyle='#F28C28';ctx.fillRect(w-270,165,180,34);ctx.fillStyle='#FFFFFF';ctx.fillRect(w-270,199,180,34);ctx.fillStyle='#138808';ctx.fillRect(w-270,233,180,34);
        ctx.strokeStyle=palette.accent;ctx.lineWidth=4;ctx.beginPath();ctx.arc(w-180,216,13,0,Math.PI*2);ctx.stroke();ctx.restore();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = palette.badgeBg;
      rrPath(ctx, w / 2 - 210, 84, 420, 48, 24); ctx.fill();
      ctx.strokeStyle = palette.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = palette.badgeText;
      ctx.font = '600 22px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
      ctx.fillText('SmR  ·  വേരും തളിരും Family', w / 2, 116);

      var medY = 278;
      ctx.fillStyle = palette.accentSoft; ctx.beginPath(); ctx.arc(w / 2, medY, 96, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = palette.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w / 2, medY, 84, 0, Math.PI * 2); ctx.stroke();
      var iconEmoji = ev.celebrationEmoji || ev.emoji || (kind === 'birthday' ? '🎂' : (kind === 'wedding' || kind === 'engagement') ? '💍' : kind === 'death' ? '🕯️' : '🎉');
      ctx.font = '76px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.fillText(iconEmoji, w / 2, medY + 26);

      var dtObj = ev.date instanceof Date ? ev.date : new Date();
      var dateText = dtObj.toLocaleDateString(undefined, { day: '2-digit', month: 'long', year: 'numeric' });
      var subDateText = ev.hijriLabel ? dateText + '  ·  ' + ev.hijriLabel : dateText;
      ctx.fillStyle = palette.accent;
      ctx.font = '600 24px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
      ctx.fillText(subDateText, w / 2, 420);

      var mainTitle = params.cardTitle || (kind === 'birthday' ? 'HAPPY BIRTHDAY' : (kind === 'wedding' || kind === 'engagement') ? 'HAPPY ANNIVERSARY' : (ev.name || 'Family Celebration'));
      ctx.fillStyle = palette.textPrimary;
      ctx.font = '700 54px Georgia, "Noto Sans Malayalam", serif';
      var titleLines = wrapCanvasLines(ctx, mainTitle, w - 160, 2);
      var cursorY = 492;
      titleLines.forEach(function (line) { ctx.fillText(line, w / 2, cursorY); cursorY += 62; });

      if (ev.mlTitle) {
        ctx.fillStyle = palette.accent;
        ctx.font = '700 36px "Noto Sans Malayalam", "Manjari", sans-serif';
        ctx.fillText(ev.mlTitle, w / 2, cursorY + 8);
        cursorY += 56;
      }
      var displayMember = params.cardMember || ev.member || '';
      if (kind !== 'celebration' && displayMember) {
        ctx.fillStyle = palette.textMuted;
        ctx.font = '600 30px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
        ctx.fillText(displayMember, w / 2, cursorY + 6);
        cursorY += 46;
      }

      var dividerY = Math.max(cursorY + 18, 632);
      ctx.strokeStyle = palette.accent; ctx.globalAlpha = 0.4; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w / 2 - 140, dividerY); ctx.lineTo(w / 2 + 140, dividerY); ctx.stroke(); ctx.globalAlpha = 1;

      var boxX = 88, boxY = dividerY + 34, boxW = w - 176, boxH = 380;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      rrPath(ctx, boxX, boxY, boxW, boxH, 24); ctx.fill();
      ctx.strokeStyle = palette.accent; ctx.globalAlpha = 0.28; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;

      var cleanMsg = String(message || '').trim() || ev.celebrationGreeting || ev.greeting || 'Warm wishes, love, and prayers to our entire family.';
      var cleanMsgMl = String(params.messageMl || ev.messageMl || '').trim() || (kind === 'birthday' ? 'ഹൃദയം നിറഞ്ഞ ജന്മദിനാശംസകൾ! എല്ലാ നന്മകളും നേരുന്നു.' : kind === 'wedding' ? 'സ്നേഹവും സന്തോഷവും നിറഞ്ഞ വിവാഹ വാർഷികാശംസകൾ!' : '');
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.textPrimary;
      ctx.font = '500 27px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
      var msgLines = wrapCanvasLines(ctx, cleanMsg, boxW - 84, cleanMsgMl ? 4 : 7);
      var lh = 40, startMsgY = boxY + 66;
      msgLines.forEach(function (line, i) { ctx.fillText(line, w / 2, startMsgY + i * lh); });
      if (cleanMsgMl) {
        var mlStartY = startMsgY + msgLines.length * lh + 26;
        ctx.fillStyle = palette.accent;
        ctx.font = '500 30px "Noto Sans Malayalam", "Manjari", sans-serif';
        var mlLines = wrapCanvasLines(ctx, cleanMsgMl, boxW - 84, 5);
        mlLines.forEach(function (line, i) { ctx.fillText(line, w / 2, mlStartY + i * 40); });
      }

      var footerY = 1140, cleanSender = String(senderName || '').trim();
      if (cleanSender) {
        ctx.fillStyle = palette.textMuted; ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(kind === 'death' ? 'Remembered with Prayers by' : 'Warm Wishes From', w / 2, footerY);
        ctx.fillStyle = palette.accent; ctx.font = '700 34px Georgia, sans-serif';
        ctx.fillText(cleanSender, w / 2, footerY + 46);
      } else {
        ctx.fillStyle = palette.accent; ctx.font = '600 28px Georgia, sans-serif';
        ctx.fillText('Together We Make a Family', w / 2, footerY + 26);
      }
      ctx.fillStyle = palette.textMuted; ctx.globalAlpha = 0.72;
      ctx.font = '500 20px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
      ctx.fillText('ഒരു വേരിൽ നിന്ന് പടർന്ന സ്നേഹത്തിന്റെ അനേകം ശാഖകൾ', w / 2, 1265);
      ctx.globalAlpha = 1;

      var slug = (mainTitle + '-' + (params.cardMember || ev.member || 'family')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
      var fileName = (slug || 'family-greeting') + '-card.png';
      // Include actual member portrait(s) in family-event greeting cards.
      var portraits = Array.isArray(ev.folks) ? ev.folks.filter(function (p) { return p && p.photo; }).slice(0, 2) : [];
      var eventPhotoUrl = (kind === 'celebration' || kind === 'custom') ? (ev.imageUrl || (window.FTEventArtwork && window.FTEventArtwork.imageFor(ev)) || '') : '';
      var cardPhotoUrl = String(params.photoDataUrl || '');
      var cardPhotoJob = cardPhotoUrl ? new Promise(function(done){var im=new Image();im.onload=function(){done(im);};im.onerror=function(){done(null);};im.src=cardPhotoUrl;}) : Promise.resolve(null);
      var photoJobs = portraits.map(function (p) {
        return new Promise(function (done) {
          var im = new Image();
          if (/^https?:/i.test(String(p.photo))) im.crossOrigin = 'anonymous';
          im.onload = function () { done(im); };
          im.onerror = function () { done(null); };
          im.src = p.photo;
        });
      });
      var eventPhotoJob = eventPhotoUrl ? new Promise(function(done){var im=new Image();im.crossOrigin='anonymous';im.onload=function(){done(im);};im.onerror=function(){done(null);};im.src=eventPhotoUrl;}) : Promise.resolve(null);
      Promise.all([Promise.all(photoJobs),eventPhotoJob,cardPhotoJob]).then(function (parts) {
        var loaded=parts[0], eventPhoto=parts[1], cardPhoto=parts[2];
        var pics = loaded.filter(Boolean);
        if(cardPhoto){eventPhoto=cardPhoto;}
        if(eventPhoto){ctx.save();ctx.beginPath();ctx.arc(w/2,medY,82,0,Math.PI*2);ctx.clip();var hs=Math.max(164/eventPhoto.width,164/eventPhoto.height),hw=eventPhoto.width*hs,hh=eventPhoto.height*hs;ctx.drawImage(eventPhoto,w/2-hw/2,medY-hh/2,hw,hh);ctx.restore();ctx.save();ctx.strokeStyle=palette.accent;ctx.lineWidth=8;ctx.beginPath();ctx.arc(w/2,medY,87,0,Math.PI*2);ctx.stroke();ctx.restore();}
        function drawPortrait(im, x, y, radius) {
          ctx.save(); ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
          var scale = Math.max((radius * 2) / im.width, (radius * 2) / im.height);
          var dw = im.width * scale, dh = im.height * scale;
          ctx.drawImage(im, x - dw / 2, y - dh / 2, dw, dh);
          ctx.restore();
          ctx.save(); ctx.strokeStyle = palette.accent; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.arc(x, y, radius + 5, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        if (!eventPhoto && pics.length > 1) {
          drawPortrait(pics[0], w / 2 - 78, medY, 68);
          drawPortrait(pics[1], w / 2 + 78, medY, 68);
        } else if (!eventPhoto && pics.length === 1) {
          drawPortrait(pics[0], w / 2, medY, 78);
        }
        canvas.toBlob(function (blob) {
          if (!blob) return reject(new Error('PNG encoding failed.'));
          resolve({ blob: blob, dataUrl: canvas.toDataURL('image/png'), fileName: fileName });
        }, 'image/png');
      }).catch(function () {
        canvas.toBlob(function (blob) {
          if (!blob) return reject(new Error('PNG encoding failed.'));
          resolve({ blob: blob, dataUrl: canvas.toDataURL('image/png'), fileName: fileName });
        }, 'image/png');
      });
    });
  }

  async function renderGreetingCardVideo(params) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('Video recording is not supported in this browser. Please use a recent Chrome browser.');
    if (!window.FTMusic || !window.FTMusic.createCaptureStream) throw new Error('Music recording is unavailable.');
    var musicKind = (params.event && params.event.kind === 'celebration') ? 'celebration' : 'birthday';
    var imageResult = await renderGreetingCardPng(params);
    var image = new Image(); image.src = imageResult.dataUrl;
    await new Promise(function(resolve,reject){ image.onload=resolve; image.onerror=function(){reject(new Error('Could not prepare the greeting card image.'));}; });
    var canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1350;
    var ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Could not initialize video canvas.');
    ctx.drawImage(image,0,0,1080,1350);
    var videoStream = canvas.captureStream(24), keepDrawing = true, videoRaf = 0;
    function drawVideoFrame() {
      if (!keepDrawing) return;
      ctx.drawImage(image,0,0,1080,1350);
      videoRaf = requestAnimationFrame(drawVideoFrame);
    }
    drawVideoFrame();
    var audioStream = await window.FTMusic.createCaptureStream(musicKind,'greeting-card-video',params.event && (params.event.theme || params.event.celebrationTheme));
    var stream = new MediaStream(videoStream.getVideoTracks().concat(audioStream.getAudioTracks()));
    var mime = '';
    var candidates = ['video/mp4;codecs=h264,aac','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
    for (var i=0;i<candidates.length;i++) if (MediaRecorder.isTypeSupported(candidates[i])) { mime=candidates[i]; break; }
    if (!mime) { stream.getTracks().forEach(function(t){t.stop();}); window.FTMusic.stop(); throw new Error('This browser does not support an exportable video format.'); }
    var recorder = new MediaRecorder(stream,{mimeType:mime}), chunks=[];
    var stopped = new Promise(function(resolve,reject){
      recorder.ondataavailable=function(e){if(e.data && e.data.size)chunks.push(e.data);};
      recorder.onerror=function(){reject(new Error('Video recording failed.'));};
      recorder.onstop=function(){resolve(new Blob(chunks,{type:mime}));};
    });
    recorder.start(250);
    await new Promise(function(resolve){setTimeout(resolve,15000);});
    keepDrawing = false; cancelAnimationFrame(videoRaf);
    if (recorder.state !== 'inactive') recorder.stop();
    var blob = await stopped;
    window.FTMusic.stop(); stream.getTracks().forEach(function(t){t.stop();});
    if (!blob.size) throw new Error('The video file is empty.');
    var ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    return {blob:blob,fileName:imageResult.fileName.replace(/-card\.png$/,'-music-card.'+ext),mimeType:mime};
  }

  window.FTGreetingCard = {
    renderPng: renderGreetingCardPng,
    downloadVideo: async function(params) {
      var res=await renderGreetingCardVideo(params), url=URL.createObjectURL(res.blob), a=document.createElement('a');
      a.href=url; a.download=res.fileName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){URL.revokeObjectURL(url);},30000); return res;
    },
    prepareVideoForShare: async function(params) {
      var res=await renderGreetingCardVideo(params);
      var file=new File([res.blob],res.fileName,{type:res.mimeType});
      return {file:file,fileName:res.fileName};
    },
    sharePreparedVideo: function(prepared, params) {
      var file=prepared && prepared.file;
      if(!file) return Promise.reject(new Error('Please prepare the music video first.'));
      if(!navigator.share || (navigator.canShare && !navigator.canShare({files:[file]}))) {
        return Promise.reject(new Error('Video sharing is not supported here. Please use Download Music Video, then share the saved video.'));
      }
      // Call navigator.share immediately from the button click, before any await.
      return navigator.share({title:'SmR Family Greeting',text:(params && params.message) || '',files:[file]});
    },
    downloadPreparedVideo: function(prepared) {
      var file=prepared && prepared.file;
      if(!file) throw new Error('Please prepare the music video first.');
      var url=URL.createObjectURL(file), a=document.createElement('a');
      a.href=url; a.download=prepared.fileName || file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){URL.revokeObjectURL(url);},30000);
      return 'downloaded';
    },
    downloadPng: async function (params) {
      var res = await renderGreetingCardPng(params);
      var url = URL.createObjectURL(res.blob);
      var a = document.createElement('a'); a.href = url; a.download = res.fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      return res;
    },
    sharePng: async function (params) {
      var res = await renderGreetingCardPng(params);
      try {
        var file = new File([res.blob], res.fileName, { type: 'image/png' });
        if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
          await navigator.share({ title: ((params.event && params.event.name) || 'Family Celebration') + ' · SmR വേരും തളിരും', text: params.message || '', files: [file] });
          return 'shared';
        }
      } catch (e) { /* fall through */ }
      var url = URL.createObjectURL(res.blob);
      var a = document.createElement('a'); a.href = url; a.download = res.fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      return 'downloaded';
    }
  };

  /* ==========================================================================
     5. INTERACTIVE FAMILY MAP (Google Maps JS or Leaflet + OSM Zero-Key Fallback)
     ========================================================================== */
  var GEO_CACHE_KEY = 'ourFamilyGeoCache_v1';
  var GEO_MAX_AGE = 29 * 24 * 60 * 60 * 1000;
  var MAPS_LOCAL_KEY = 'ourFamilyGoogleMapsKey';
  var DEFAULT_CENTER = { lat: 10.1632, lng: 76.6413 };

  var mapsState = {
    googleFailed: false,
    googleLoaded: false,
    leafletLoaded: false,
    pendingFocusId: null,
    searchQuery: '',
    regionFilter: 'all',
    statusFilter: 'all',
    connectionMode: 'all',
    mapType: 'roadmap',
    sidebarTab: 'pinned',
    routeOpen: false,
    routeOriginId: 'gps',
    routeDestId: '',
    travelMode: 'DRIVING',
    userLocation: null,
    selectedMemberId: null,
    routeResult: null,
    cachedContacts: {}
  };

  window.gm_authFailure = function () { mapsState.googleFailed = true; };

  function loadGeoCache() {
    try {
      var raw = localStorage.getItem(GEO_CACHE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw), now = Date.now(), out = {};
      Object.keys(parsed || {}).forEach(function (k) {
        var v = parsed[k];
        if (v && typeof v.lat === 'number' && typeof v.lng === 'number' && Number.isFinite(v.lat) && Number.isFinite(v.lng) && (now - (v.cachedAt || 0) <= GEO_MAX_AGE)) {
          out[k] = v;
        }
      });
      return out;
    } catch (e) { return {}; }
  }
  function saveGeoCache(cache) {
    try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache)); } catch (e) { }
  }
  var geoCache = loadGeoCache();
  function normKey(addr) { return String(addr || '').trim().toLowerCase().replace(/\s+/g, ' '); }

  async function getConfiguredGoogleKey() {
    var local = '';
    try { local = String(localStorage.getItem(MAPS_LOCAL_KEY) || '').trim(); } catch (e) { }
    if (local) return local;
    try {
      var r = await fetch('/api/smart/maps-config', { credentials: 'same-origin' });
      if (r.ok) {
        var j = await r.json();
        return String((j && j.apiKey) || '').trim();
      }
    } catch (e) { }
    return '';
  }

  function loadGoogleMapsSdk(apiKey) {
    if (window.google && window.google.maps) { mapsState.googleLoaded = true; return Promise.resolve(true); }
    if (!apiKey || mapsState.googleFailed) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var id = 'ft-gmaps-sdk';
      var ex = document.getElementById(id);
      if (ex) {
        setTimeout(function () { resolve(Boolean(window.google && window.google.maps && !mapsState.googleFailed)); }, 600);
        return;
      }
      var s = document.createElement('script');
      s.id = id; s.async = true; s.defer = true;
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(apiKey) + '&libraries=places,geometry,routes&v=weekly';
      s.onload = function () { mapsState.googleLoaded = !mapsState.googleFailed; resolve(mapsState.googleLoaded); };
      s.onerror = function () { mapsState.googleFailed = true; resolve(false); };
      document.head.appendChild(s);
    });
  }

  function loadLeafletSdk() {
    if (window.L) { mapsState.leafletLoaded = true; return Promise.resolve(true); }
    return new Promise(function (resolve) {
      if (!document.getElementById('ft-leaflet-css')) {
        var link = document.createElement('link');
        link.id = 'ft-leaflet-css'; link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      var s = document.getElementById('ft-leaflet-js');
      if (s) {
        var chk = setInterval(function () { if (window.L) { clearInterval(chk); mapsState.leafletLoaded = true; resolve(true); } }, 80);
        setTimeout(function () { clearInterval(chk); resolve(Boolean(window.L)); }, 8000);
        return;
      }
      s = document.createElement('script'); s.id = 'ft-leaflet-js'; s.async = true;
      s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      s.onload = function () { mapsState.leafletLoaded = true; resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  async function ensureMapEngine() {
    // Use the zero-key Leaflet/OpenStreetMap engine for the Family Map.
    // This avoids Google Maps API-key errors and billing/key restrictions.
    var okL = await loadLeafletSdk();
    return okL ? 'leaflet' : 'none';
  }

  async function geocodeSingleAddress(addrText) {
    var clean = String(addrText || '').trim();
    if (!clean) return null;
    var k = normKey(clean);
    if (geoCache[k]) return geoCache[k];

    // Try Google Geocoder if SDK available
    if (window.google && window.google.maps && window.google.maps.Geocoder && !mapsState.googleFailed) {
      try {
        var res = await new Promise(function (resolve) {
          var gc = new window.google.maps.Geocoder();
          gc.geocode({ address: clean }, function (results, status) {
            if (status === 'OK' && results && results[0] && results[0].geometry && results[0].geometry.location) {
              var loc = results[0].geometry.location;
              resolve({ lat: loc.lat(), lng: loc.lng(), formattedAddress: results[0].formatted_address || clean, placeId: results[0].place_id || '', cachedAt: Date.now() });
            } else resolve(null);
          });
        });
        if (res) { geoCache[k] = res; saveGeoCache(geoCache); return res; }
      } catch (e) { }
    }

    // Fallback to OpenStreetMap Nominatim (no key required)
    try {
      var resp = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=' + encodeURIComponent(clean));
      if (resp.ok) {
        var arr = await resp.json();
        if (Array.isArray(arr) && arr[0]) {
          var hit = {
            lat: Number(arr[0].lat),
            lng: Number(arr[0].lon),
            formattedAddress: arr[0].display_name || clean,
            placeId: arr[0].place_id ? String(arr[0].place_id) : '',
            structured: extractStructuredFromNominatim(arr[0]),
            cachedAt: Date.now()
          };
          if (Number.isFinite(hit.lat) && Number.isFinite(hit.lng)) {
            geoCache[k] = hit; saveGeoCache(geoCache);
            return hit;
          }
        }
      }
    } catch (e) { }
    return null;
  }

  async function reverseGeocodeCoords(lat, lng) {
    if (window.google && window.google.maps && window.google.maps.Geocoder && !mapsState.googleFailed) {
      try {
        var gRes = await new Promise(function (resolve) {
          var gc = new window.google.maps.Geocoder();
          gc.geocode({ location: { lat: lat, lng: lng } }, function (results, status) {
            if (status === 'OK' && results && results[0]) {
              resolve(extractStructuredFromGooglePlace(results[0].address_components, results[0].formatted_address));
            } else resolve(null);
          });
        });
        if (gRes) return gRes;
      } catch (e) { }
    }
    try {
      var r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lng));
      if (r.ok) {
        var j = await r.json();
        return extractStructuredFromNominatim(j);
      }
    } catch (e) { }
    return null;
  }

  async function searchAddressSuggestions(query) {
    var clean = String(query || '').trim();
    if (clean.length < 3) return [];

    // 1. Try Google Places AutocompleteSuggestion if Google SDK + Places is active
    try {
      var key = await getConfiguredGoogleKey();
      if (key && !mapsState.googleFailed) {
        var okG = await loadGoogleMapsSdk(key);
        if (okG && window.google && window.google.maps && window.google.maps.places && window.google.maps.places.AutocompleteSuggestion) {
          var gRes = await window.google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: clean });
          var list = (gRes && gRes.suggestions) || [];
          if (list.length) {
            return list.map(function (s) {
              var pred = s.placePrediction;
              var fullText = (pred && pred.text && pred.text.text) || clean;
              var parts = fullText.split(',');
              return {
                label: parts[0].trim(),
                sublabel: parts.slice(1).join(',').trim() || fullText,
                resolve: async function () {
                  try {
                    var place = pred.toPlace();
                    await place.fetchFields({ fields: ['formattedAddress', 'addressComponents', 'location', 'id', 'displayName'] });
                    var parsed = extractStructuredFromGooglePlace(place.addressComponents, place.formattedAddress || fullText, place.displayName || '');
                    var loc = place.location;
                    var lat = loc ? (typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat)) : null;
                    var lng = loc ? (typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng)) : null;
                    return Object.assign({}, parsed, {
                      address: parsed.address || place.formattedAddress || fullText,
                      lat: (typeof lat === 'number' && Number.isFinite(lat)) ? Math.round(lat * 1e6) / 1e6 : null,
                      lng: (typeof lng === 'number' && Number.isFinite(lng)) ? Math.round(lng * 1e6) / 1e6 : null,
                      placeId: place.id || ''
                    });
                  } catch (err) {
                    return { address: fullText };
                  }
                }
              };
            });
          }
        }
      }
    } catch (e) { /* fall through to OSM */ }

    // 2. Free OpenStreetMap Nominatim autocomplete
    try {
      var nom = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=' + encodeURIComponent(clean));
      if (nom.ok) {
        var rows = await nom.json();
        if (Array.isArray(rows) && rows.length) {
          return rows.map(function (row) {
            var parsed = extractStructuredFromNominatim(row);
            var lat = Number(row.lat), lng = Number(row.lon);
            var full = parsed.address || row.display_name || '';
            var primary = parsed.houseName || parsed.street || parsed.city || row.name || full.split(',')[0].trim();
            var sub = [parsed.city, parsed.district, parsed.state, parsed.pincode].filter(Boolean).join(', ') || full;
            return {
              label: primary,
              sublabel: sub,
              resolve: async function () {
                return Object.assign({}, parsed, {
                  address: full,
                  lat: Number.isFinite(lat) ? Math.round(lat * 1e6) / 1e6 : null,
                  lng: Number.isFinite(lng) ? Math.round(lng * 1e6) / 1e6 : null,
                  placeId: row.place_id ? 'osm:' + String(row.place_id) : ''
                });
              }
            };
          });
        }
      }
    } catch (e) { /* fall through to Photon */ }

    // 3. Photon (Komoot OpenStreetMap geocoder) fallback
    try {
      var ph = await fetch('https://photon.komoot.io/api/?limit=6&q=' + encodeURIComponent(clean));
      if (ph.ok) {
        var pj = await ph.json();
        var feats = (pj && Array.isArray(pj.features)) ? pj.features : [];
        return feats.map(function (feat) {
          var parsed = extractStructuredFromPhoton(feat);
          var coords = feat.geometry && feat.geometry.coordinates;
          var lng = Array.isArray(coords) ? Number(coords[0]) : NaN;
          var lat = Array.isArray(coords) ? Number(coords[1]) : NaN;
          var prop = feat.properties || {};
          var full = parsed.address || prop.name || '';
          var primary = prop.name || parsed.houseName || parsed.street || parsed.city || full;
          var sub = [parsed.city, parsed.district, parsed.state, parsed.pincode].filter(Boolean).join(', ') || full;
          return {
            label: primary,
            sublabel: sub,
            resolve: async function () {
              return Object.assign({}, parsed, {
                address: full,
                lat: Number.isFinite(lat) ? Math.round(lat * 1e6) / 1e6 : null,
                lng: Number.isFinite(lng) ? Math.round(lng * 1e6) / 1e6 : null,
                placeId: prop.osm_id ? 'osm:' + String(prop.osm_id) : ''
              });
            }
          };
        });
      }
    } catch (e) { }

    return [];
  }

  function attachAddressAutocomplete(inputEl, options) {
    if (!inputEl || inputEl.dataset.ftAcBound) return;
    inputEl.dataset.ftAcBound = '1';
    options = options || {};

    var wrap = inputEl.closest('.ft-ac-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'ft-ac-wrap';
      if (inputEl.parentNode) {
        inputEl.parentNode.insertBefore(wrap, inputEl);
        wrap.appendChild(inputEl);
      }
    }

    var listEl = document.createElement('ul');
    listEl.className = 'ft-ac-list';
    listEl.setAttribute('role', 'listbox');
    listEl.hidden = true;
    wrap.appendChild(listEl);

    var debounceTimer = null;
    var reqSeq = 0;
    var currentItems = [];
    var activeIdx = -1;

    function closeList() {
      listEl.hidden = true;
      activeIdx = -1;
    }

    async function pickItem(item) {
      if (!item) return;
      closeList();
      inputEl.value = item.sublabel && item.label !== item.sublabel
        ? item.label + ', ' + item.sublabel
        : item.label;
      var resolved = await item.resolve();
      if (resolved && resolved.address) inputEl.value = resolved.address;
      if (typeof options.onSelect === 'function') options.onSelect(resolved);
    }

    function renderItems(items, statusMsg) {
      currentItems = items || [];
      activeIdx = -1;
      listEl.innerHTML = '';
      if (statusMsg) {
        var li = document.createElement('li');
        li.className = 'ft-ac-status';
        li.textContent = statusMsg;
        listEl.appendChild(li);
        listEl.hidden = false;
        return;
      }
      if (!currentItems.length) {
        closeList();
        return;
      }
      currentItems.forEach(function (item, idx) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ft-ac-item';
        btn.setAttribute('role', 'option');
        btn.innerHTML = '<strong>📍 ' + esc(item.label) + '</strong>' +
          (item.sublabel ? '<small>' + esc(item.sublabel) + '</small>' : '');
        btn.onmousedown = function (e) { e.preventDefault(); pickItem(item); };
        btn.dataset.idx = String(idx);
        li.appendChild(btn);
        listEl.appendChild(li);
      });
      listEl.hidden = false;
    }

    function syncHighlight() {
      listEl.querySelectorAll('.ft-ac-item').forEach(function (btn, idx) {
        btn.classList.toggle('active', idx === activeIdx);
      });
    }

    inputEl.addEventListener('input', function () {
      clearTimeout(debounceTimer);
      var q = inputEl.value.trim();
      if (q.length < 3) { closeList(); return; }
      debounceTimer = setTimeout(async function () {
        var mySeq = ++reqSeq;
        renderItems([], 'Searching places…');
        var results = await searchAddressSuggestions(q);
        if (mySeq !== reqSeq) return;
        if (results.length) renderItems(results);
        else renderItems([], 'No matching places found — try town or district.');
      }, 320);
    });

    inputEl.addEventListener('keydown', function (e) {
      if (listEl.hidden || !currentItems.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % currentItems.length;
        syncHighlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = activeIdx <= 0 ? currentItems.length - 1 : activeIdx - 1;
        syncHighlight();
      } else if (e.key === 'Enter' && activeIdx >= 0 && currentItems[activeIdx]) {
        e.preventDefault();
        pickItem(currentItems[activeIdx]);
      } else if (e.key === 'Escape') {
        closeList();
      }
    });

    document.addEventListener('mousedown', function (e) {
      if (!wrap.contains(e.target)) closeList();
    });
  }

  /* ---------- Interactive Pin Picker Modal ---------- */
  async function openPinPickerModal(options) {
    options = options || {};
    var curLat = typeof options.lat === 'number' && Number.isFinite(options.lat) ? options.lat : DEFAULT_CENTER.lat;
    var curLng = typeof options.lng === 'number' && Number.isFinite(options.lng) ? options.lng : DEFAULT_CENTER.lng;
    var curStructured = null;

    var ov = document.createElement('div'); ov.className = 'ft-pin-ov';
    ov.innerHTML = '<div class="ft-pin-box">' +
      '<div class="ft-pin-h"><h3>📍 Pick Home Location Pin</h3><button type="button" class="secondary ft-pin-close">✕</button></div>' +
      '<div class="ft-pin-search" style="margin:8px 0;display:flex;gap:8px;flex-wrap:wrap"><input type="text" id="ftPinPincodeIn" inputmode="numeric" autocomplete="postal-code" maxlength="6" pattern="[0-9]{6}" placeholder="Enter 6-digit Indian PIN code" style="flex:1;min-width:150px"><button type="button" class="secondary" id="ftPinPincodeBtn">📮 Find by PIN</button></div>' +
      '<div class="ft-pin-search" style="display:flex;gap:8px;flex-wrap:wrap"><input type="search" id="ftPinSearchIn" placeholder="Search place, town, or address..." value="' + esc(options.initialAddress || '') + '" style="flex:1;min-width:150px"><button type="button" class="secondary" id="ftPinFindBtn">🔍 Find</button><button type="button" class="secondary" id="ftPinGpsBtn">📍 GPS</button></div>' +
      '<div class="ft-pin-map" id="ftPinMapCanvas"></div>' +
      '<div class="ft-pin-foot"><span id="ftPinCoordText">' + curLat.toFixed(6) + ', ' + curLng.toFixed(6) + ' · Click map or drag pin</span><div><button type="button" class="secondary ft-pin-close">Cancel</button> <button type="button" id="ftPinConfirmBtn">✓ Confirm Location</button></div></div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;background:rgba(8,18,12,.72);';
    var pinBox = ov.querySelector('.ft-pin-box');
    if (pinBox) pinBox.style.cssText = 'width:min(760px,100%);max-height:calc(100dvh - 20px);overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:12px;border-radius:16px;background:#fff;';
    var pinMap = ov.querySelector('#ftPinMapCanvas');
    if (pinMap) pinMap.style.cssText = 'width:100%;height:clamp(180px,34dvh,340px);min-height:180px;flex:0 0 auto;border-radius:12px;overflow:hidden;';
    var pinFoot = ov.querySelector('.ft-pin-foot');
    if (pinFoot) pinFoot.style.cssText = 'position:sticky;bottom:-12px;z-index:2;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 0 4px;background:#fff;border-top:1px solid #e2e8e0;';
    ov.querySelectorAll('.ft-pin-search').forEach(function (row) { row.style.display = 'flex'; row.style.flexWrap = 'wrap'; row.style.gap = '8px'; });
    ov.querySelectorAll('.ft-pin-search input').forEach(function (input) { input.style.flex = '1 1 170px'; input.style.minWidth = '0'; });
    ov.querySelectorAll('.ft-pin-search button').forEach(function (button) { button.style.flex = '0 0 auto'; });
    ov.querySelectorAll('.ft-pin-close').forEach(function (b) { b.onclick = function () { ov.remove(); }; });

    var engine = await ensureMapEngine();
    var coordEl = ov.querySelector('#ftPinCoordText');
    var canvas = ov.querySelector('#ftPinMapCanvas');
    var gMap = null, gMarker = null, lMap = null, lMarker = null;

    function updatePos(lat, lng, pan) {
      curLat = Math.round(lat * 1e6) / 1e6;
      curLng = Math.round(lng * 1e6) / 1e6;
      coordEl.textContent = curLat.toFixed(6) + ', ' + curLng.toFixed(6) + ' · Updating address…';
      if (gMarker) gMarker.setPosition({ lat: curLat, lng: curLng });
      if (gMap && pan) gMap.panTo({ lat: curLat, lng: curLng });
      if (lMarker) lMarker.setLatLng([curLat, curLng]);
      if (lMap && pan) lMap.setView([curLat, curLng], Math.max(lMap.getZoom(), 14));
      reverseGeocodeCoords(curLat, curLng).then(function (st) {
        curStructured = st;
        if (st && st.address) coordEl.textContent = curLat.toFixed(5) + ', ' + curLng.toFixed(5) + ' · ' + st.address.slice(0, 72);
        else coordEl.textContent = curLat.toFixed(6) + ', ' + curLng.toFixed(6);
      });
    }

    if (engine === 'google') {
      gMap = new window.google.maps.Map(canvas, { center: { lat: curLat, lng: curLng }, zoom: options.lat ? 15 : 8, streetViewControl: false });
      gMarker = new window.google.maps.Marker({ position: { lat: curLat, lng: curLng }, map: gMap, draggable: true });
      gMap.addListener('click', function (ev) { updatePos(ev.latLng.lat(), ev.latLng.lng(), false); });
      gMarker.addListener('dragend', function (ev) { updatePos(ev.latLng.lat(), ev.latLng.lng(), false); });
    } else if (engine === 'leaflet' && window.L) {
      lMap = window.L.map(canvas).setView([curLat, curLng], options.lat ? 17 : 16);
      // Free, no-key OpenStreetMap street tiles; no paid map provider.
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        crossOrigin: true
      }).addTo(lMap);
      lMarker = window.L.marker([curLat, curLng], { draggable: true }).addTo(lMap);
      lMap.on('click', function (ev) { updatePos(ev.latlng.lat, ev.latlng.lng, false); });
      lMarker.on('dragend', function () { var ll = lMarker.getLatLng(); updatePos(ll.lat, ll.lng, false); });
      setTimeout(function () { lMap.invalidateSize(); }, 180);
    } else {
      canvas.innerHTML = '<div style="padding:32px;text-align:center">Map tiles unavailable offline. Use GPS or type coordinates directly.</div>';
    }

    if (options.initialAddress && !(typeof options.lat === 'number' && Number.isFinite(options.lat))) {
      geocodeSingleAddress(options.initialAddress).then(function (hit) {
        if (hit) updatePos(hit.lat, hit.lng, true);
      });
    }

    var pinSearchIn = ov.querySelector('#ftPinSearchIn');
    attachAddressAutocomplete(pinSearchIn, {
      onSelect: function (res) {
        if (res && typeof res.lat === 'number' && typeof res.lng === 'number') {
          updatePos(res.lat, res.lng, true);
        }
      }
    });

    async function findByPin(rawPin) {
      var pin = String(rawPin || '').replace(/\s+/g, '');
      if (!/^[0-9]{6}$/.test(pin)) {
        coordEl.textContent = 'Please enter a valid 6-digit Indian PIN code.';
        return;
      }
      var pinBtn = ov.querySelector('#ftPinPincodeBtn');
      pinBtn.disabled = true;
      pinBtn.textContent = 'Searching…';
      coordEl.textContent = 'Finding approximate area for PIN ' + pin + '…';
      var hit = null;
      try {
        var pinUrl = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&country=India&postalcode=' + encodeURIComponent(pin);
        var pinResp = await fetch(pinUrl, { headers: { 'Accept': 'application/json' } });
        if (pinResp.ok) {
          var pinRows = await pinResp.json();
          if (Array.isArray(pinRows) && pinRows.length) {
            var row = pinRows[0], lat = Number(row.lat), lng = Number(row.lon);
            if (Number.isFinite(lat) && Number.isFinite(lng)) hit = { lat: lat, lng: lng, structured: extractStructuredFromNominatim(row) };
          }
        }
        if (!hit) {
          var phResp = await fetch('https://photon.komoot.io/api/?limit=5&q=' + encodeURIComponent(pin + ', India'));
          if (phResp.ok) {
            var phData = await phResp.json();
            var feats = phData && Array.isArray(phData.features) ? phData.features : [];
            var match = feats.find(function (f) {
              var props = f.properties || {};
              return String(props.postcode || '').replace(/\s+/g, '') === pin &&
                String(props.country || '').toLowerCase() === 'india';
            });
            if (match && match.geometry && Array.isArray(match.geometry.coordinates)) {
              var lng2 = Number(match.geometry.coordinates[0]), lat2 = Number(match.geometry.coordinates[1]);
              if (Number.isFinite(lat2) && Number.isFinite(lng2)) hit = { lat: lat2, lng: lng2, structured: extractStructuredFromPhoton(match) };
            }
          }
        }
      } catch (e) {
        coordEl.textContent = 'PIN search failed. Check your internet connection and try again.';
      } finally {
        pinBtn.disabled = false;
        pinBtn.textContent = '📮 Find by PIN';
      }
      if (hit) {
        updatePos(hit.lat, hit.lng, true);
        if (hit.structured) curStructured = hit.structured;
        coordEl.textContent = 'Approximate area for PIN ' + pin + ' — adjust the pin, then Confirm Location.';
      } else if (coordEl.textContent.indexOf('PIN search failed') !== 0) {
        coordEl.textContent = 'PIN code not found. Check the 6 digits or search by town/address.';
      }
    }

    ov.querySelector('#ftPinFindBtn').onclick = async function () {
      var q = pinSearchIn.value.trim();
      if (!q) { coordEl.textContent = 'Enter a place, address, or 6-digit PIN code first.'; return; }
      if (/^[0-9]{6}$/.test(q)) {
        ov.querySelector('#ftPinPincodeIn').value = q;
        await findByPin(q);
        return;
      }
      var findBtn = ov.querySelector('#ftPinFindBtn');
      findBtn.disabled = true;
      findBtn.textContent = 'Searching…';
      coordEl.textContent = 'Searching "' + q + '"…';
      try {
        var hit = await geocodeSingleAddress(q);
        if (hit) updatePos(hit.lat, hit.lng, true);
        else coordEl.textContent = 'Place not found — try a nearby town name or PIN code.';
      } catch (e) {
        coordEl.textContent = 'Search failed. Check your internet connection and try again.';
      } finally {
        findBtn.disabled = false;
        findBtn.textContent = '🔍 Find';
      }
    };

    ov.querySelector('#ftPinPincodeBtn').onclick = function () {
      findByPin(ov.querySelector('#ftPinPincodeIn').value);
    };

    ov.querySelector('#ftPinGpsBtn').onclick = function () {
      if (!navigator.geolocation) { coordEl.textContent = 'GPS not supported in this browser.'; return; }
      coordEl.textContent = 'Reading GPS...';
      navigator.geolocation.getCurrentPosition(function (pos) {
        updatePos(pos.coords.latitude, pos.coords.longitude, true);
      }, function () {
        coordEl.textContent = 'Could not read GPS location.';
      }, { enableHighAccuracy: true, timeout: 10000 });
    };

    ov.querySelector('#ftPinConfirmBtn').onclick = function () {
      if (typeof options.onConfirm === 'function') {
        options.onConfirm({ lat: curLat, lng: curLng, structured: curStructured });
      }
      ov.remove();
    };
  }

  /* ---------- Render Full Interactive Family Map View ---------- */
  async function loadMergedContacts() {
    var contacts = {};
    try {
      var r = await fetch('/api/smart/contacts', { credentials: 'same-origin' });
      if (r.ok) {
        var j = await r.json();
        contacts = (j && j.contacts) || {};
      }
    } catch (e) { }
    mapsState.cachedContacts = contacts;
    return contacts;
  }

  function mergeMemberWithContact(p, c) {
    var hidden = c && c.hidden && !isAdmin();
    if (hidden) return Object.assign({}, p, { _hiddenContact: true });
    var m = Object.assign({}, p);
    var src = c || {};
    ['mobile', 'mobile2', 'whatsapp', 'email', 'facebook', 'instagram', 'houseName', 'street', 'landmark', 'city', 'district', 'state', 'pincode', 'country', 'placeId'].forEach(function (k) {
      if (src[k]) m[k] = src[k];
    });
    if (typeof src.lat === 'number' && Number.isFinite(src.lat)) m.lat = src.lat;
    if (typeof src.lng === 'number' && Number.isFinite(src.lng)) m.lng = src.lng;
    m.address = composeFullAddress(m) || src.address || p.address || '';
    return m;
  }

  async function renderMap(sec) {
    var pplRaw = (typeof window.people !== 'undefined' && Array.isArray(window.people)) ? window.people : [];
    var contacts = await loadMergedContacts();
    var allMerged = pplRaw.map(function (p) { return mergeMemberWithContact(p, contacts[p.id]); });
    allMerged.sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || '')); });

    var livingFn = function (p) { return p.livingStatus || (p.death ? 'Deceased' : 'Living'); };
    var regionFn = function (p) { return String(p.district || p.city || p.state || p.country || '').trim(); };

    var withAddress = allMerged.filter(function (p) {
      return Boolean(p.address || (typeof p.lat === 'number' && typeof p.lng === 'number'));
    });
    var withoutAddress = allMerged.filter(function (p) {
      return !p.address && !(typeof p.lat === 'number' && typeof p.lng === 'number');
    });

    var regions = {};
    withAddress.forEach(function (p) { var rg = regionFn(p); if (rg) regions[rg] = (regions[rg] || 0) + 1; });
    var regionList = Object.keys(regions).sort(function (a, b) { return regions[b] - regions[a] || a.localeCompare(b); });

    sec.innerHTML =
      '<div class="ft-map-wrap">' +
      ' <div class="ft-map-head">' +
      '  <div><h2>🗺️ Family Map &amp; Addresses</h2><div id="ftMapSub" style="font-size:12.5px;color:#52614f">Loading map…</div></div>' +
      '  <div class="ft-map-stats" id="ftMapStats"></div>' +
      ' </div>' +
      ' <div class="ft-map-controls">' +
      '  <button type="button" class="secondary' + (mapsState.routeOpen ? ' on' : '') + '" id="ftMapRouteToggle">🧭 Plan Route</button>' +
      '  <button type="button" class="secondary" id="ftMapMyLoc">📍 My Location</button>' +
      '  <select id="ftMapConnMode" aria-label="Connection lines">' +
      '   <option value="all"' + (mapsState.connectionMode === 'all' ? ' selected' : '') + '>All Links</option>' +
      '   <option value="spouse"' + (mapsState.connectionMode === 'spouse' ? ' selected' : '') + '>Spouse Only</option>' +
      '   <option value="parent_child"' + (mapsState.connectionMode === 'parent_child' ? ' selected' : '') + '>Parent ↔ Child Only</option>' +
      '   <option value="off"' + (mapsState.connectionMode === 'off' ? ' selected' : '') + '>Links Off</option>' +
      '  </select>' +
      '  <button type="button" class="secondary" id="ftMapFitAll">⌖ Fit All</button>' +
      '<span class="ft-map-free-label" title="Free OpenStreetMap tiles; no API key or paid map service">🗺️ Free Street Map</span>' +
      '  <select id="ftMapRegion"><option value="all">All Areas (' + regionList.length + ')</option>' + regionList.map(function (rg) { return '<option value="' + esc(rg) + '"' + (mapsState.regionFilter === rg ? ' selected' : '') + '>' + esc(rg) + ' (' + regions[rg] + ')</option>'; }).join('') + '</select>' +
      '  <select id="ftMapStatus"><option value="all">All Status</option><option value="Living"' + (mapsState.statusFilter === 'Living' ? ' selected' : '') + '>Living</option><option value="Deceased"' + (mapsState.statusFilter === 'Deceased' ? ' selected' : '') + '>Deceased</option></select>' +
      ' </div>' +
      ' <div class="ft-map-route" id="ftMapRouteBox" style="display:' + (mapsState.routeOpen ? 'grid' : 'none') + '">' +
      '  <div class="field"><label>Starting Point</label><select id="ftRouteOrig"></select></div>' +
      '  <div class="field"><label>Destination</label><select id="ftRouteDest"></select></div>' +
      '  <div class="field"><label>Travel Mode</label><select id="ftRouteMode"><option value="DRIVING">🚗 Car / Driving</option><option value="TWO_WHEELER">🏍️ Two-Wheeler</option><option value="WALKING">🚶 Walking</option></select></div>' +
      '  <div style="display:flex;gap:6px"><button type="button" id="ftRouteGo">Show Route</button><button type="button" class="secondary" id="ftRouteClear">Clear</button></div>' +
      '  <div class="ft-route-summary" id="ftRouteSummary" style="display:none"></div>' +
      ' </div>' +
      ' <div class="ft-map-body">' +
      '  <div>' +
      '   <div class="ft-map-stage"><div class="ft-map-canvas" id="ftMapCanvas"></div><div class="ft-map-status" id="ftMapEngineTag">Preparing map…</div></div>' +
      '   <div class="ft-map-detail" id="ftMapDetail" style="display:none"></div>' +
      '  </div>' +
      '  <aside class="ft-map-sidebar">' +
      '   <input type="search" id="ftMapSearch" placeholder="Search member, house, city, pincode..." value="' + esc(mapsState.searchQuery) + '">' +
      '   <div class="ft-map-tabs"><button type="button" class="secondary' + (mapsState.sidebarTab === 'pinned' ? ' on' : '') + '" id="ftTabPinned">Pinned Homes (' + withAddress.length + ')</button><button type="button" class="secondary' + (mapsState.sidebarTab === 'missing' ? ' on' : '') + '" id="ftTabMissing">Needs Address (' + withoutAddress.length + ')</button></div>' +
      '   <div class="ft-map-list" id="ftMapSidebarList"></div>' +
      '  </aside>' +
      ' </div>' +
      '</div>';

    var engine = await ensureMapEngine();
    var canvas = sec.querySelector('#ftMapCanvas');
    var tagEl = sec.querySelector('#ftMapEngineTag');
    tagEl.textContent = engine === 'google' ? 'Google Maps Interactive' : engine === 'leaflet' ? 'OpenStreetMap Interactive (No API Key Needed)' : 'Offline List View';

    var gMap = null, lMap = null, mapObjs = [];
    if (engine === 'google') {
      gMap = new window.google.maps.Map(canvas, {
        center: DEFAULT_CENTER, zoom: 7,
        mapTypeId: mapsState.mapType === 'hybrid' ? 'hybrid' : mapsState.mapType === 'terrain' ? 'terrain' : 'roadmap',
        streetViewControl: true, fullscreenControl: true
      });
    } else if (engine === 'leaflet' && window.L) {
      lMap = window.L.map(canvas).setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 7);
      // All in-app map views use free, no-key OpenStreetMap street tiles.
      lMap._ftTile = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        crossOrigin: true
      }).addTo(lMap);
      setTimeout(function () { if (lMap) lMap.invalidateSize(); }, 180);
    }

    function computeState() {
      var filtered = withAddress.filter(function (p) {
        if (mapsState.statusFilter !== 'all' && livingFn(p) !== mapsState.statusFilter) return false;
        if (mapsState.regionFilter !== 'all' && regionFn(p) !== mapsState.regionFilter) return false;
        return true;
      });
      var resolved = {};
      withAddress.forEach(function (p) {
        if (typeof p.lat === 'number' && typeof p.lng === 'number') {
          resolved[p.id] = { lat: p.lat, lng: p.lng, address: p.address || (p.lat.toFixed(4) + ', ' + p.lng.toFixed(4)) };
        } else if (p.address) {
          var hit = geoCache[normKey(p.address)];
          if (hit) resolved[p.id] = { lat: hit.lat, lng: hit.lng, address: p.address };
        }
      });
      var clusterMap = {};
      filtered.forEach(function (p) {
        var c = resolved[p.id]; if (!c) return;
        var key = c.lat.toFixed(4) + ',' + c.lng.toFixed(4);
        if (!clusterMap[key]) clusterMap[key] = { key: key, lat: c.lat, lng: c.lng, address: c.address, area: regionFn(p), members: [p] };
        else clusterMap[key].members.push(p);
      });
      var clusters = Object.keys(clusterMap).map(function (k) { return clusterMap[k]; });

      var edges = [], seen = {}, active = {};
      filtered.forEach(function (p) { active[p.id] = true; });
      var byId = {}; allMerged.forEach(function (p) { byId[p.id] = p; });
      filtered.forEach(function (p) {
        var c1 = resolved[p.id]; if (!c1) return;
        if (p.spouse && active[p.spouse] && resolved[p.spouse]) {
          var c2 = resolved[p.spouse];
          if (c1.lat.toFixed(4) !== c2.lat.toFixed(4) || c1.lng.toFixed(4) !== c2.lng.toFixed(4)) {
            var k = [p.id, p.spouse].sort().join('::sp');
            if (!seen[k]) { seen[k] = true; edges.push({ kind: 'spouse', from: c1, to: c2, ids: [p.id, p.spouse] }); }
          }
        }
        [p.father, p.mother].forEach(function (pid) {
          if (!pid || !active[pid] || !resolved[pid]) return;
          var c2 = resolved[pid];
          if (c1.lat.toFixed(4) !== c2.lat.toFixed(4) || c1.lng.toFixed(4) !== c2.lng.toFixed(4)) {
            var k = pid + '->' + p.id;
            if (!seen[k]) { seen[k] = true; edges.push({ kind: 'parent_child', from: c2, to: c1, ids: [pid, p.id] }); }
          }
        });
      });

      return { filtered: filtered, resolved: resolved, clusters: clusters, edges: edges, byId: byId };
    }

    function clearMapGraphics() {
      mapObjs.forEach(function (o) {
        try {
          if (o && typeof o.setMap === 'function') o.setMap(null);
          else if (o && typeof o.remove === 'function') o.remove();
        } catch (e) { }
      });
      mapObjs = [];
    }

    function redrawAll(fitCamera) {
      if (!sec.isConnected) return;
      var st = computeState();
      sec.querySelector('#ftMapSub').textContent = withAddress.length + ' of ' + allMerged.length + ' members have addresses · ' + st.clusters.length + ' pinned homes';
      sec.querySelector('#ftMapStats').innerHTML =
        '<div class="ft-map-stat"><strong>' + withAddress.length + '</strong>Mapped</div>' +
        '<div class="ft-map-stat"><strong>' + st.clusters.length + '</strong>Homes</div>' +
        '<div class="ft-map-stat"><strong>' + regionList.length + '</strong>Areas</div>' +
        '<div class="ft-map-stat"><strong>' + st.edges.length + '</strong>Links</div>';

      // Populate route dropdowns
      var origSel = sec.querySelector('#ftRouteOrig'), destSel = sec.querySelector('#ftRouteDest');
      var mappedList = withAddress.filter(function (m) { return Boolean(st.resolved[m.id]); });
      var memberOpts = mappedList.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.name) + (regionFn(m) ? ' (' + esc(regionFn(m)) + ')' : '') + '</option>'; }).join('');
      origSel.innerHTML = '<option value="gps">📍 My Current GPS Location</option>' + memberOpts;
      destSel.innerHTML = '<option value="">Choose destination member…</option>' + memberOpts;
      origSel.value = mapsState.routeOriginId || 'gps';
      if (mapsState.routeDestId && mappedList.some(function (m) { return m.id === mapsState.routeDestId; })) destSel.value = mapsState.routeDestId;
      sec.querySelector('#ftRouteMode').value = mapsState.travelMode;

      clearMapGraphics();

      // Connection lines
      var visEdges = mapsState.connectionMode === 'off' ? [] : (mapsState.connectionMode === 'all' ? st.edges : st.edges.filter(function (e) { return e.kind === mapsState.connectionMode; }));
      visEdges.forEach(function (edge) {
        var hl = mapsState.selectedMemberId && edge.ids.indexOf(mapsState.selectedMemberId) >= 0;
        var dim = mapsState.selectedMemberId && !hl;
        var color = edge.kind === 'spouse' ? '#D9A441' : (hl ? '#16A34A' : '#14532D');
        var weight = hl ? 4 : (edge.kind === 'spouse' ? 3 : 2);
        var opacity = dim ? 0.22 : (hl ? 0.95 : 0.72);
        if (gMap && window.google) {
          mapObjs.push(new window.google.maps.Polyline({ path: [edge.from, edge.to], geodesic: true, strokeColor: color, strokeOpacity: opacity, strokeWeight: weight, map: gMap }));
        } else if (lMap && window.L) {
          mapObjs.push(window.L.polyline([[edge.from.lat, edge.from.lng], [edge.to.lat, edge.to.lng]], { color: color, weight: weight, opacity: opacity, dashArray: edge.kind === 'spouse' ? '6 5' : null }).addTo(lMap));
        }
      });

      // Active route polyline
      if (mapsState.routeResult && mapsState.routeResult.path && mapsState.routeResult.path.length >= 2) {
        if (gMap && window.google) {
          mapObjs.push(new window.google.maps.Polyline({ path: mapsState.routeResult.path, geodesic: !mapsState.routeResult.isRoad, strokeColor: '#2563EB', strokeOpacity: 0.92, strokeWeight: 5, map: gMap }));
        } else if (lMap && window.L) {
          mapObjs.push(window.L.polyline(mapsState.routeResult.path.map(function (pt) { return [pt.lat, pt.lng]; }), { color: '#2563EB', weight: 5, opacity: 0.9 }).addTo(lMap));
        }
      }

      // User GPS pin
      if (mapsState.userLocation) {
        if (gMap && window.google) {
          mapObjs.push(new window.google.maps.Marker({ position: mapsState.userLocation, map: gMap, title: 'Your Location', icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#2563EB', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } }));
        } else if (lMap && window.L) {
          mapObjs.push(window.L.circleMarker([mapsState.userLocation.lat, mapsState.userLocation.lng], { radius: 8, fillColor: '#2563EB', color: '#fff', weight: 2, fillOpacity: 1 }).bindPopup('📍 Your Current Location').addTo(lMap));
        }
      }

      // Cluster markers
      st.clusters.forEach(function (cl) {
        var primary = cl.members[0];
        var isSel = cl.members.some(function (m) { return m.id === mapsState.selectedMemberId; });
        var color = isSel ? '#C9A23F' : (primary.gender === 'Male' ? '#1D4ED8' : primary.gender === 'Female' ? '#BE185D' : '#14532D');
        var labelText = cl.members.length > 1 ? primary.name.split(' ')[0] + ' +' + (cl.members.length - 1) : primary.name;
        var popupHtml = '<div style="min-width:210px;font-family:inherit"><b>' + esc(labelText) + '</b><div style="font-size:12px;color:#555;margin:3px 0">' + esc(cl.address) + '</div>' +
          cl.members.map(function (m) { return '<div style="margin-top:4px;font-size:12.5px">👤 <b>' + esc(m.name) + '</b></div>'; }).join('') +
          '<div style="margin-top:7px"><a target="_blank" rel="noopener" href="' + esc(buildGoogleMapsDirectionsUrl(cl.address, cl.lat, cl.lng)) + '">🧭 Directions in Google Maps</a></div></div>';

        if (gMap && window.google) {
          var mk = new window.google.maps.Marker({
            position: { lat: cl.lat, lng: cl.lng },
            map: gMap,
            title: labelText + ' · ' + cl.address,
            label: cl.members.length > 1 ? { text: String(cl.members.length), color: '#fff', fontWeight: 'bold' } : undefined,
            icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: isSel ? 12 : 9, fillColor: color, fillOpacity: 0.95, strokeColor: '#fff', strokeWeight: 2 }
          });
          mk.addListener('click', function () {
            mapsState.selectedMemberId = primary.id;
            redrawAll(false);
            renderDetailPanel(cl, st);
          });
          mapObjs.push(mk);
        } else if (lMap && window.L) {
          var icon = window.L.divIcon({
            className: 'ft-lpin',
            html: '<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%)">' +
              '<div style="background:' + (isSel ? '#0d361e' : '#ffffff') + ';color:' + (isSel ? '#fce394' : '#18181b') + ';border:1px solid ' + color + ';border-radius:6px;padding:1px 6px;font-size:10.5px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.22)">' + esc(labelText) + '</div>' +
              '<div style="width:14px;height:14px;border-radius:50%;background:' + color + ';border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);margin-top:2px"></div></div>',
            iconSize: [0, 0]
          });
          var lm = window.L.marker([cl.lat, cl.lng], { icon: icon }).addTo(lMap).bindPopup(popupHtml);
          lm.on('click', function () {
            mapsState.selectedMemberId = primary.id;
            renderSidebar(st);
            renderDetailPanel(cl, st);
          });
          mapObjs.push(lm);
        }
      });

      if (fitCamera && st.clusters.length) {
        if (gMap && window.google) {
          if (st.clusters.length === 1) { gMap.setCenter({ lat: st.clusters[0].lat, lng: st.clusters[0].lng }); gMap.setZoom(13); }
          else {
            var gb = new window.google.maps.LatLngBounds();
            st.clusters.forEach(function (c) { gb.extend({ lat: c.lat, lng: c.lng }); });
            gMap.fitBounds(gb, 50);
          }
        } else if (lMap && window.L) {
          if (st.clusters.length === 1) lMap.setView([st.clusters[0].lat, st.clusters[0].lng], 13);
          else lMap.fitBounds(st.clusters.map(function (c) { return [c.lat, c.lng]; }), { padding: [40, 40], maxZoom: 14 });
        }
      }

      renderSidebar(st);
      if (mapsState.selectedMemberId) {
        var selCl = st.clusters.find(function (c) { return c.members.some(function (m) { return m.id === mapsState.selectedMemberId; }); });
        if (selCl) renderDetailPanel(selCl, st);
      }
    }

    function renderDetailPanel(cl, st) {
      var box = sec.querySelector('#ftMapDetail');
      if (!cl) { box.style.display = 'none'; return; }
      var sel = cl.members.find(function (m) { return m.id === mapsState.selectedMemberId; }) || cl.members[0];
      var rel = typeof window.autoRelation === 'function' ? window.autoRelation(sel) : '';
      var distMe = mapsState.userLocation ? haversineKm(mapsState.userLocation, cl) : null;

      // Nearest relatives
      var c1 = st.resolved[sel.id];
      var nearest = [];
      if (c1) {
        withAddress.forEach(function (other) {
          if (other.id === sel.id) return;
          var c2 = st.resolved[other.id]; if (!c2) return;
          nearest.push({ person: other, km: haversineKm(c1, c2) });
        });
        nearest.sort(function (a, b) { return a.km - b.km; });
        nearest = nearest.slice(0, 6);
      }

      box.style.display = 'block';
      box.innerHTML =
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:10px;border-bottom:1px solid #e2eadc;padding-bottom:10px">' +
        ' <div><strong style="font-size:16px">' + esc(sel.name) + '</strong>' + (rel ? ' <small style="color:#66745f">(' + esc(rel) + ')</small>' : '') +
        ' <div style="font-size:13px;color:#52614f;margin-top:3px">🏠 ' + esc(cl.address) + (distMe != null ? ' · ' + (distMe < 1 ? '<1 km from you' : Math.round(distMe) + ' km from you') : '') + '</div></div>' +
        ' <div style="display:flex;flex-wrap:wrap;gap:6px">' +
        '  <a class="sm-btn" style="text-decoration:none" target="_blank" rel="noopener" href="' + esc(buildGoogleMapsDirectionsUrl(cl.address, cl.lat, cl.lng)) + '">🧭 Directions</a>' +
        '  <a class="sm-btn" style="text-decoration:none" target="_blank" rel="noopener" href="' + esc(buildGoogleMapsSearchUrl(cl.address, cl.lat, cl.lng)) + '">🗺️ Google Maps</a>' +
        '  <button type="button" class="secondary" id="ftDetProfile">👤 Profile</button>' +
        '  <button type="button" class="secondary" id="ftDetRoute">🚗 Route Here</button>' +
        ' </div>' +
        '</div>' +
        (cl.members.length > 1 ? '<div style="margin-top:8px;font-size:12.5px"><b>Household Members (' + cl.members.length + '):</b> ' + cl.members.map(function (m) { return '<button type="button" class="secondary ft-hh-btn" data-id="' + esc(m.id) + '" style="margin:3px;padding:4px 8px;font-size:12px">' + esc(m.name) + '</button>'; }).join('') + '</div>' : '') +
        (nearest.length ? '<div style="margin-top:10px"><strong style="font-size:13px">Nearest Relatives:</strong><div class="ft-near-grid">' + nearest.map(function (nr) { return '<div class="ft-near-card"><span><b>' + esc(nr.person.name) + '</b><br><small>' + esc(regionFn(nr.person) || nr.person.address.slice(0, 35)) + '</small></span><button type="button" class="secondary ft-jump-rel" data-id="' + esc(nr.person.id) + '">' + (nr.km < 1 ? '<1 km' : Math.round(nr.km) + ' km') + '</button></div>'; }).join('') + '</div></div>' : '');

      box.querySelector('#ftDetProfile').onclick = function () { if (window.showMemberProfile) window.showMemberProfile(sel.id); };
      box.querySelector('#ftDetRoute').onclick = function () {
        mapsState.routeOpen = true;
        mapsState.routeDestId = sel.id;
        sec.querySelector('#ftMapRouteBox').style.display = 'grid';
        sec.querySelector('#ftRouteDest').value = sel.id;
        sec.querySelector('#ftRouteGo').click();
      };
      box.querySelectorAll('.ft-hh-btn,.ft-jump-rel').forEach(function (b) {
        b.onclick = function () {
          var tid = b.dataset.id;
          focusId(tid, st);
        };
      });
    }

    function focusId(memberId, st) {
      mapsState.selectedMemberId = memberId;
      var coord = st.resolved[memberId];
      var cl = st.clusters.find(function (c) { return c.members.some(function (m) { return m.id === memberId; }); });
      if (coord) {
        if (gMap && window.google) { gMap.panTo({ lat: coord.lat, lng: coord.lng }); gMap.setZoom(14); }
        else if (lMap && window.L) { lMap.setView([coord.lat, coord.lng], 14); }
      }
      redrawAll(false);
      if (cl) renderDetailPanel(cl, st);
    }

    function renderSidebar(st) {
      var listEl = sec.querySelector('#ftMapSidebarList');
      var q = mapsState.searchQuery.trim().toLowerCase();
      var src = mapsState.sidebarTab === 'pinned' ? st.filtered : withoutAddress;
      var items = src.filter(function (p) {
        if (!q) return true;
        return [p.name, p.nickname, p.address, p.city, p.district, p.pincode].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
      });
      if (!items.length) {
        listEl.innerHTML = '<div class="sm-empty"><b>No members found</b><span>Try another filter or search term.</span></div>';
        return;
      }
      listEl.innerHTML = items.map(function (p) {
        var on = p.id === mapsState.selectedMemberId;
        var hasPin = Boolean(st.resolved[p.id]);
        if (mapsState.sidebarTab === 'pinned') {
          return '<div class="ft-map-item' + (on ? ' on' : '') + '" data-mid="' + esc(p.id) + '">' +
            '<strong>' + esc(p.name) + '</strong>' +
            '<small style="color:#52614f">' + esc(p.address) + '</small>' +
            '<small>' + (hasPin ? '📍 Pinned' : '⏳ Locating…') + '</small></div>';
        }
        return '<div class="ft-map-item" data-edit-mid="' + esc(p.id) + '">' +
          '<strong>' + esc(p.name) + '</strong>' +
          '<small style="color:#7b4038">No address yet · Tap Edit to add</small></div>';
      }).join('');

      listEl.querySelectorAll('[data-mid]').forEach(function (el) {
        el.onclick = function () { focusId(el.dataset.mid, st); };
      });
      listEl.querySelectorAll('[data-edit-mid]').forEach(function (el) {
        el.onclick = function () {
          var p = (window.people || []).find(function (x) { return String(x.id) === String(el.dataset.editMid); });
          if (p && window.openModal) window.openModal(p);
        };
      });
    }

    // Bind controls
    sec.querySelector('#ftMapRouteToggle').onclick = function () {
      mapsState.routeOpen = !mapsState.routeOpen;
      sec.querySelector('#ftMapRouteToggle').classList.toggle('on', mapsState.routeOpen);
      sec.querySelector('#ftMapRouteBox').style.display = mapsState.routeOpen ? 'grid' : 'none';
    };
    sec.querySelector('#ftMapMyLoc').onclick = function () {
      if (!navigator.geolocation) { sec.querySelector('#ftMapSub').textContent = 'GPS not supported in this browser.'; return; }
      navigator.geolocation.getCurrentPosition(function (pos) {
        mapsState.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (gMap && window.google) { gMap.panTo(mapsState.userLocation); gMap.setZoom(13); }
        else if (lMap && window.L) { lMap.setView([mapsState.userLocation.lat, mapsState.userLocation.lng], 13); }
        redrawAll(false);
      }, function () {
        sec.querySelector('#ftMapSub').textContent = 'Location permission denied or unavailable.';
      }, { enableHighAccuracy: true, timeout: 10000 });
    };
    sec.querySelector('#ftMapConnMode').onchange = function (e) { mapsState.connectionMode = e.target.value; redrawAll(false); };
    sec.querySelector('#ftMapFitAll').onclick = function () { mapsState.selectedMemberId = null; sec.querySelector('#ftMapDetail').style.display = 'none'; redrawAll(true); };
    sec.querySelector('#ftMapLayer').onchange = function (e) { mapsState.mapType = e.target.value; renderMap(sec); };
    sec.querySelector('#ftMapRegion').onchange = function (e) { mapsState.regionFilter = e.target.value; redrawAll(true); };
    sec.querySelector('#ftMapStatus').onchange = function (e) { mapsState.statusFilter = e.target.value; redrawAll(true); };
    sec.querySelector('#ftMapSearch').oninput = function (e) { mapsState.searchQuery = e.target.value; renderSidebar(computeState()); };
    sec.querySelector('#ftTabPinned').onclick = function () { mapsState.sidebarTab = 'pinned'; sec.querySelector('#ftTabPinned').classList.add('on'); sec.querySelector('#ftTabMissing').classList.remove('on'); renderSidebar(computeState()); };
    sec.querySelector('#ftTabMissing').onclick = function () { mapsState.sidebarTab = 'missing'; sec.querySelector('#ftTabMissing').classList.add('on'); sec.querySelector('#ftTabPinned').classList.remove('on'); renderSidebar(computeState()); };

    sec.querySelector('#ftRouteClear').onclick = function () {
      mapsState.routeResult = null;
      sec.querySelector('#ftRouteSummary').style.display = 'none';
      redrawAll(false);
    };
    sec.querySelector('#ftRouteGo').onclick = async function () {
      var st = computeState();
      var origId = sec.querySelector('#ftRouteOrig').value;
      var destId = sec.querySelector('#ftRouteDest').value;
      var mode = sec.querySelector('#ftRouteMode').value;
      mapsState.routeOriginId = origId; mapsState.routeDestId = destId; mapsState.travelMode = mode;
      var sumEl = sec.querySelector('#ftRouteSummary');
      var destMember = st.byId[destId], destCoord = st.resolved[destId];
      if (!destMember || !destCoord) {
        sumEl.style.display = 'flex'; sumEl.innerHTML = '<span>Please select a destination family member with a pinned address.</span>';
        return;
      }
      var origCoord = null, origLabel = 'My Location';
      if (origId === 'gps') {
        if (!mapsState.userLocation) {
          sumEl.style.display = 'flex'; sumEl.innerHTML = '<span>Getting your GPS location…</span>';
          await new Promise(function (resolve) {
            if (!navigator.geolocation) return resolve();
            navigator.geolocation.getCurrentPosition(function (pos) {
              mapsState.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              resolve();
            }, function () { resolve(); }, { enableHighAccuracy: true, timeout: 9000 });
          });
        }
        origCoord = mapsState.userLocation;
      } else {
        var om = st.byId[origId];
        if (om && st.resolved[origId]) { origCoord = st.resolved[origId]; origLabel = om.name; }
      }
      if (!origCoord) {
        sumEl.style.display = 'flex'; sumEl.innerHTML = '<span>Could not get GPS location — choose a family member as Starting Point instead.</span>';
        return;
      }

      var extUrl = buildGoogleMapsRouteUrl(origCoord, destCoord, mode);
      var straightKm = haversineKm(origCoord, destCoord);
      var path = [origCoord, destCoord], distKm = straightKm, durTxt = 'Direct aerial distance', isRoad = false;

      if (gMap && window.google && window.google.maps.DirectionsService) {
        try {
          var gMode = mode === 'WALKING' ? window.google.maps.TravelMode.WALKING : window.google.maps.TravelMode.DRIVING;
          var dr = await new Promise(function (resolve) {
            new window.google.maps.DirectionsService().route({ origin: origCoord, destination: destCoord, travelMode: gMode }, function (res, status) {
              resolve(status === 'OK' ? res : null);
            });
          });
          if (dr && dr.routes && dr.routes[0] && dr.routes[0].legs && dr.routes[0].legs[0]) {
            var leg = dr.routes[0].legs[0];
            distKm = (leg.distance && leg.distance.value) ? leg.distance.value / 1000 : straightKm;
            durTxt = (leg.duration && leg.duration.text) || durTxt;
            path = (dr.routes[0].overview_path || []).map(function (pt) { return { lat: pt.lat(), lng: pt.lng() }; });
            isRoad = path.length >= 2;
          }
        } catch (e) { }
      } else {
        // OSRM public road routing fallback for Leaflet
        try {
          var osrmProf = mode === 'WALKING' ? 'foot' : 'driving';
          var r = await fetch('https://router.project-osrm.org/route/v1/' + osrmProf + '/' + origCoord.lng + ',' + origCoord.lat + ';' + destCoord.lng + ',' + destCoord.lat + '?overview=full&geometries=geojson');
          if (r.ok) {
            var oj = await r.json();
            if (oj && oj.routes && oj.routes[0]) {
              distKm = oj.routes[0].distance / 1000;
              durTxt = formatDurationMinutes(oj.routes[0].duration / 60) || durTxt;
              path = oj.routes[0].geometry.coordinates.map(function (c) { return { lat: c[1], lng: c[0] }; });
              isRoad = true;
            }
          }
        } catch (e) { }
      }

      mapsState.routeResult = { path: path, isRoad: isRoad };
      sumEl.style.display = 'flex';
      sumEl.innerHTML = '<span>🚗 <b>' + esc(origLabel) + ' → ' + esc(destMember.name) + '</b> · ' + distKm.toFixed(1) + ' km · ' + esc(durTxt) + '</span>' +
        '<a target="_blank" rel="noopener" href="' + esc(extUrl) + '">Open Turn-by-Turn in Google Maps ↗</a>';
      redrawAll(false);
    };

    redrawAll(true);

    // Handle deep focus request (from Member Profile -> "View in Family Map")
    if (mapsState.pendingFocusId) {
      var fid = mapsState.pendingFocusId;
      mapsState.pendingFocusId = null;
      var stNow = computeState();
      if (stNow.resolved[fid]) focusId(fid, stNow);
    }

    // Background geocode addresses without explicit lat/lng
    var toGeocode = [];
    var seenAddr = {};
    withAddress.forEach(function (p) {
      if (typeof p.lat === 'number' && typeof p.lng === 'number') return;
      var k = normKey(p.address);
      if (k && !geoCache[k] && !seenAddr[k]) { seenAddr[k] = true; toGeocode.push(p.address); }
    });
    if (toGeocode.length) {
      (async function () {
        for (var i = 0; i < toGeocode.length; i++) {
          if (!sec.isConnected) break;
          await geocodeSingleAddress(toGeocode[i]);
          if (sec.isConnected) redrawAll(false);
          if (engine !== 'google') await new Promise(function (r) { setTimeout(r, 1150); });
        }
      })();
    }
  }

  window.FTMap = {
    renderMap: renderMap,
    openPinPickerModal: openPinPickerModal,
    geocodeSingleAddress: geocodeSingleAddress,
    searchAddressSuggestions: searchAddressSuggestions,
    attachAddressAutocomplete: attachAddressAutocomplete,
    focusMemberOnMap: function (memberId) {
      mapsState.pendingFocusId = memberId;
      mapsState.selectedMemberId = memberId;
      var nb = document.querySelector('.navbtn[data-smart="map"]');
      if (nb) nb.click();
    }
  };
})();
