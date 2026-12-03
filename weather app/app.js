(() => {
  "use strict";

  const state = {
    unit: localStorage.getItem("weather-unit") === "fahrenheit" ? "fahrenheit" : "celsius",
    place: null, forecast: null, lastQuery: "", selectedIndex: -1,
    searchController: null, forecastController: null, debounceTimer: null
  };
  const ui = {
    input: document.querySelector("#city-search"), form: document.querySelector("#search-form"), suggestions: document.querySelector("#suggestions"),
    error: document.querySelector("#error"), errorMessage: document.querySelector("#error-message"), retry: document.querySelector("#retry-button"),
    notice: document.querySelector("#notice"), empty: document.querySelector("#empty-state"), loading: document.querySelector("#loading"),
    content: document.querySelector("#weather-content"), location: document.querySelector("#location-button")
  };

  // WMO interpretation codes are explicit; all forecast rows use the same mapping.
  const weatherCodes = {
    0:{label:"Clear sky",icon:"sun",theme:"clear"},1:{label:"Mainly clear",icon:"sun",theme:"clear"},2:{label:"Partly cloudy",icon:"partly",theme:"cloud"},3:{label:"Overcast",icon:"cloud",theme:"cloud"},
    45:{label:"Fog",icon:"fog",theme:"cloud"},48:{label:"Rime fog",icon:"fog",theme:"cloud"},51:{label:"Light drizzle",icon:"rain",theme:"rain"},53:{label:"Drizzle",icon:"rain",theme:"rain"},55:{label:"Dense drizzle",icon:"rain",theme:"rain"},56:{label:"Light freezing drizzle",icon:"rain",theme:"rain"},57:{label:"Freezing drizzle",icon:"rain",theme:"rain"},
    61:{label:"Light rain",icon:"rain",theme:"rain"},63:{label:"Rain",icon:"rain",theme:"rain"},65:{label:"Heavy rain",icon:"rain",theme:"rain"},66:{label:"Light freezing rain",icon:"rain",theme:"rain"},67:{label:"Freezing rain",icon:"rain",theme:"rain"},71:{label:"Light snow",icon:"snow",theme:"snow"},73:{label:"Snow",icon:"snow",theme:"snow"},75:{label:"Heavy snow",icon:"snow",theme:"snow"},77:{label:"Snow grains",icon:"snow",theme:"snow"},
    80:{label:"Light showers",icon:"rain",theme:"rain"},81:{label:"Showers",icon:"rain",theme:"rain"},82:{label:"Heavy showers",icon:"rain",theme:"rain"},85:{label:"Snow showers",icon:"snow",theme:"snow"},86:{label:"Heavy snow showers",icon:"snow",theme:"snow"},95:{label:"Thunderstorm",icon:"storm",theme:"storm"},96:{label:"Thunderstorm with hail",icon:"storm",theme:"storm"},99:{label:"Heavy thunderstorm with hail",icon:"storm",theme:"storm"}
  };
  const palettes = {
    clear:["#f8fbff","#e5f1fc","#dceeff"], cloud:["#f2f7fa","#e4edf2","#e6eff4"], rain:["#edf4f8","#dce9f1","#dcecf5"],
    snow:["#f8fbff","#eaf2fb","#e8f0fa"], storm:["#f0f1f7","#dfe2ed","#e5e7f0"]
  };
  const iconShapes = {
    sun:'<circle cx="32" cy="32" r="12" fill="currentColor"/><g stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M32 5v7M32 52v7M5 32h7M52 32h7M13 13l5 5M46 46l5 5M51 13l-5 5M18 46l-5 5"/></g>',
    cloud:'<path d="M17 48h28a11 11 0 0 0 1-22 16 16 0 0 0-30-3A13 13 0 0 0 17 48Z" fill="currentColor"/>',
    partly:'<circle cx="40" cy="22" r="10" fill="#efb84f"/><g stroke="#efb84f" stroke-width="3" stroke-linecap="round"><path d="M40 5v5M40 34v4M23 22h5M52 22h5M28 10l4 4M49 31l4 4M52 10l-4 4"/></g><path d="M14 50h30a10 10 0 0 0 1-20 14 14 0 0 0-27-2A12 12 0 0 0 14 50Z" fill="#88a9c2"/>',
    rain:'<path d="M15 39h30a10 10 0 0 0 1-20 14 14 0 0 0-27-2A12 12 0 0 0 15 39Z" fill="#83a3bc"/><g stroke="#4f97cb" stroke-width="4" stroke-linecap="round"><path d="m21 46-3 7M34 46l-3 7M47 46l-3 7"/></g>',
    snow:'<path d="M15 36h30a10 10 0 0 0 1-20 14 14 0 0 0-27-2A12 12 0 0 0 15 36Z" fill="#91abc1"/><g fill="#60a4d4"><circle cx="20" cy="47" r="3"/><circle cx="33" cy="51" r="3"/><circle cx="46" cy="45" r="3"/></g>',
    fog:'<path d="M17 31h28a9 9 0 0 0 1-18 13 13 0 0 0-25-2A11 11 0 0 0 17 31Z" fill="#94aabb"/><g stroke="#7297b1" stroke-width="3" stroke-linecap="round"><path d="M10 39h38M15 47h31M22 55h22"/></g>',
    storm:'<path d="M15 36h30a10 10 0 0 0 1-20 14 14 0 0 0-27-2A12 12 0 0 0 15 36Z" fill="#8293aa"/><path d="m34 36-9 13h8l-3 11 13-17h-9l5-7Z" fill="#edb546"/>'
  };

  function icon(code, isDay = true) {
    const data = weatherCodes[code] || {label:"Conditions unavailable",icon:"cloud",theme:"cloud"};
    const shape = !isDay && data.icon === "sun" ? '<path d="M42 12a17 17 0 1 0 10 28A19 19 0 0 1 42 12Z" fill="currentColor"/><circle cx="48" cy="15" r="2" fill="#fff"/>' : iconShapes[data.icon];
    return { ...data, svg:`<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${shape}</svg>` };
  }
  function temperature(celsius) {
    if (!Number.isFinite(celsius)) return "—";
    // The API stays metric; convert every displayed temperature locally when the unit changes.
    const value = state.unit === "fahrenheit" ? celsius * 9 / 5 + 32 : celsius;
    return `${Math.round(value)}°`;
  }
  function unitLabel() { return state.unit === "fahrenheit" ? "°F" : "°C"; }
  function setMessage(message) { ui.errorMessage.textContent = message; ui.error.hidden = false; }
  function clearMessage() { ui.error.hidden = true; ui.notice.hidden = true; }
  function showLoading() { clearMessage(); ui.empty.hidden = true; ui.content.hidden = true; ui.loading.hidden = false; }
  function showError(message) { ui.loading.hidden = true; ui.content.hidden = true; ui.empty.hidden = !state.place; setMessage(message); }
  function getCondition(code, day = true) { return icon(code, day); }
  async function fetchJson(url, signal) {
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  }
  function validPlace(place) { return place && Number.isFinite(place.latitude) && Number.isFinite(place.longitude) && place.name; }

  function closeSuggestions() { ui.suggestions.hidden = true; ui.input.setAttribute("aria-expanded", "false"); state.selectedIndex = -1; }
  function renderSuggestions(places) {
    ui.suggestions.replaceChildren();
    state.selectedIndex = -1;
    places.slice(0,5).forEach((place, index) => {
      const item = document.createElement("li"); item.setAttribute("role","option"); item.id = `suggestion-${index}`; item.setAttribute("aria-selected","false");
      const button = document.createElement("button"); button.type = "button"; button.className = "suggestion-option";
      const name = document.createElement("span"); name.className = "suggestion-city"; name.textContent = place.name;
      const meta = document.createElement("span"); meta.className = "suggestion-meta"; meta.textContent = [place.admin1, place.country].filter(Boolean).join(", ");
      button.append(name, meta); button.addEventListener("click", () => choosePlace(place)); item.append(button); ui.suggestions.append(item);
    });
    ui.suggestions.hidden = places.length === 0;
    ui.input.setAttribute("aria-expanded", String(places.length > 0));
  }
  function selectSuggestion(next) {
    const options = [...ui.suggestions.querySelectorAll('[role="option"]')];
    if (!options.length) return;
    state.selectedIndex = (next + options.length) % options.length;
    options.forEach((option, index) => {
      const selected = index === state.selectedIndex;
      option.setAttribute("aria-selected", String(selected));
      if (selected) option.scrollIntoView({block:"nearest"});
    });
    ui.input.setAttribute("aria-activedescendant", options[state.selectedIndex].id);
  }
  async function searchCities(query) {
    if (state.searchController) state.searchController.abort();
    state.searchController = new AbortController();
    const signal = state.searchController.signal;
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
      const data = await fetchJson(url, signal);
      if (signal.aborted) return;
      if (!data || (data.results !== undefined && !Array.isArray(data.results))) throw new Error("Malformed geocoding response");
      const results = (data.results || []).filter(validPlace);
      renderSuggestions(results);
      if (!results.length) { setMessage(`No cities found for “${query}”. Try another spelling.`); }
      else ui.notice.hidden = true;
    } catch (error) {
      if (error.name === "AbortError") return;
      closeSuggestions(); ui.notice.textContent = "City search is unavailable right now. Check your connection and try again."; ui.notice.hidden = false;
    }
  }
  function displayPlace(place) {
    const detail = [place.admin1 && place.admin1 !== place.name ? place.admin1 : null, place.country].filter(Boolean).join(", ");
    document.querySelector("#city-name").textContent = place.name;
    document.querySelector("#location-detail").textContent = detail || "Local forecast";
  }
  function validateForecast(data) {
    const current = data?.current, hourly = data?.hourly, daily = data?.daily;
    return current && Number.isFinite(current.temperature_2m) && Number.isFinite(current.weather_code) && Number.isFinite(current.is_day) &&
      hourly && Array.isArray(hourly.time) && Array.isArray(hourly.temperature_2m) && hourly.time.length &&
      daily && Array.isArray(daily.time) && Array.isArray(daily.weather_code) && Array.isArray(daily.temperature_2m_max) && Array.isArray(daily.temperature_2m_min) && daily.time.length;
  }
  async function choosePlace(place) {
    if (!validPlace(place)) { showError("We couldn't identify that city. Please choose a result and try again."); return; }
    closeSuggestions(); ui.input.value = place.name; state.place = place; state.lastQuery = place.name;
    localStorage.setItem("weather-city", JSON.stringify({name:place.name, latitude:place.latitude, longitude:place.longitude, country:place.country, admin1:place.admin1}));
    await loadForecast(place);
  }
  async function loadForecast(place) {
    if (state.forecastController) state.forecastController.abort();
    state.forecastController = new AbortController(); const signal = state.forecastController.signal;
    showLoading();
    try {
      const params = new URLSearchParams({latitude:place.latitude,longitude:place.longitude,current:"temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",daily:"weather_code,temperature_2m_max,temperature_2m_min",hourly:"temperature_2m,weather_code,is_day",timezone:"auto",forecast_days:"7"});
      const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`, signal);
      if (signal.aborted) return;
      if (!validateForecast(data)) throw new Error("empty");
      state.forecast = data; displayForecast();
      ui.loading.hidden = true; ui.empty.hidden = true; ui.content.hidden = false; ui.error.hidden = true;
    } catch (error) {
      if (error.name === "AbortError") return;
      if (error.message === "empty") showError("We couldn't find forecast data for this location. Try a nearby city.");
      else showError("Weather data couldn't load. Check your connection and try again.");
    }
  }
  function localDate(dateText, options) { return new Intl.DateTimeFormat(undefined, options).format(new Date(dateText)); }
  function displayForecast() {
    const data = state.forecast, current = data.current, c = getCondition(current.weather_code, current.is_day === 1);
    displayPlace(state.place);
    document.querySelector("#current-date").textContent = localDate(current.time, {weekday:"long",month:"long",day:"numeric"}).toUpperCase();
    document.querySelector("#current-icon").innerHTML = c.svg;
    document.querySelector("#current-condition-text").textContent = c.label;
    document.querySelector("#day-pill").textContent = current.is_day ? "Daytime" : "Nighttime";
    document.querySelector("#current-temp").textContent = temperature(current.temperature_2m);
    document.querySelector("#current-unit").textContent = unitLabel();
    document.querySelector("#feels-like").textContent = `${temperature(current.apparent_temperature)} ${unitLabel()}`;
    document.querySelector("#humidity").textContent = Number.isFinite(current.relative_humidity_2m) ? `${Math.round(current.relative_humidity_2m)}%` : "—";
    document.querySelector("#wind").textContent = Number.isFinite(current.wind_speed_10m) ? `${Math.round(current.wind_speed_10m)} km/h` : "—";
    const colors = palettes[c.theme]; document.documentElement.style.setProperty("--bg-top",colors[0]); document.documentElement.style.setProperty("--bg-bottom",colors[1]); document.documentElement.style.setProperty("--accent-soft",colors[2]);
    renderHourly(data); renderDaily(data);
  }
  function renderHourly(data) {
    const root = document.querySelector("#hourly-list"); root.replaceChildren();
    const hours = data.hourly, now = new Date(data.current.time);
    let start = hours.time.findIndex((time) => new Date(time) >= now);
    if (start < 0) start = 0;
    for (let i = start; i < Math.min(start + 24, hours.time.length); i++) {
      const hourCode = hours.weather_code?.[i] ?? data.current.weather_code;
      const isDay = hours.is_day?.[i] == null ? true : hours.is_day[i] === 1;
      const cond = getCondition(hourCode,isDay), item = document.createElement("div"); item.className = "hourly-item";
      const time = document.createElement("span"); time.className = "hourly-time"; time.textContent = i === start ? "Now" : localDate(hours.time[i],{hour:"numeric"});
      const pic = document.createElement("span"); pic.className = "hourly-icon"; pic.innerHTML = cond.svg; pic.setAttribute("aria-label",cond.label);
      const temp = document.createElement("span"); temp.className = "hourly-temp"; temp.textContent = temperature(hours.temperature_2m[i]);
      item.append(time,pic,temp); root.append(item);
    }
  }
  function renderDaily(data) {
    const root = document.querySelector("#daily-list"); root.replaceChildren();
    for (let i = 0; i < Math.min(7,data.daily.time.length); i++) {
      const code = data.daily.weather_code[i], condition = getCondition(code), row = document.createElement("div"); row.className = "daily-row";
      const day = document.createElement("span"); day.className = "daily-day"; day.textContent = i === 0 ? "Today" : localDate(data.daily.time[i],{weekday:"short"});
      const pic = document.createElement("span"); pic.className = "daily-icon"; pic.innerHTML = condition.svg; pic.setAttribute("aria-label",condition.label);
      const label = document.createElement("span"); label.className = "daily-condition"; label.textContent = condition.label;
      const temps = document.createElement("span"); temps.className = "daily-temps";
      const high = document.createElement("span"); high.textContent = temperature(data.daily.temperature_2m_max[i]);
      const low = document.createElement("span"); low.className = "daily-low"; low.textContent = temperature(data.daily.temperature_2m_min[i]);
      temps.append(high,low); row.append(day,pic,label,temps); root.append(row);
    }
  }
  function startSearch(query) {
    clearTimeout(state.debounceTimer);
    const trimmed = query.trim();
    if (trimmed.length < 2) { if (state.searchController) state.searchController.abort(); closeSuggestions(); ui.notice.hidden = true; return; }
    state.debounceTimer = setTimeout(() => searchCities(trimmed),300);
  }

  ui.input.addEventListener("input", () => startSearch(ui.input.value));
  ui.input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" && !ui.suggestions.hidden) { event.preventDefault(); selectSuggestion(state.selectedIndex + 1); }
    else if (event.key === "ArrowUp" && !ui.suggestions.hidden) { event.preventDefault(); selectSuggestion(state.selectedIndex < 0 ? 0 : state.selectedIndex - 1); }
    else if (event.key === "Enter" && !ui.suggestions.hidden && state.selectedIndex >= 0) { event.preventDefault(); ui.suggestions.querySelectorAll('[role="option"]')[state.selectedIndex]?.querySelector("button").click(); }
    else if (event.key === "Escape") closeSuggestions();
  });
  ui.form.addEventListener("submit", async (event) => {
    event.preventDefault(); const value = ui.input.value.trim();
    if (!value) { ui.input.focus(); return; }
    if (!ui.suggestions.hidden && state.selectedIndex >= 0) { ui.suggestions.querySelectorAll('[role="option"]')[state.selectedIndex]?.querySelector("button").click(); return; }
    clearTimeout(state.debounceTimer);
    try {
      if (state.searchController) state.searchController.abort(); state.searchController = new AbortController();
      const data = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(value)}&count=5&language=en&format=json`,state.searchController.signal);
      const place = data.results?.find(validPlace);
      if (place) choosePlace(place); else setMessage(`No cities found for “${value}”. Try another spelling.`);
    } catch (error) { if (error.name !== "AbortError") { ui.notice.textContent = "City search is unavailable right now. Check your connection and try again."; ui.notice.hidden = false; } }
  });
  document.addEventListener("click", (event) => { if (!ui.form.contains(event.target)) closeSuggestions(); });
  document.querySelectorAll("[data-unit]").forEach((button) => button.addEventListener("click", () => {
    state.unit = button.dataset.unit; localStorage.setItem("weather-unit",state.unit);
    document.querySelectorAll("[data-unit]").forEach((option) => option.setAttribute("aria-pressed",String(option === button)));
    if (state.forecast) displayForecast();
  }));
  document.querySelector("#retry-button").addEventListener("click", () => { if (state.place) loadForecast(state.place); else if (ui.input.value.trim()) ui.form.requestSubmit(); });
  document.querySelectorAll("[data-city]").forEach((button) => button.addEventListener("click", () => { ui.input.value = button.dataset.city; ui.form.requestSubmit(); }));
  ui.location.addEventListener("click", () => {
    if (!navigator.geolocation) { setMessage("Your browser doesn't support location. Search for a city instead."); return; }
    clearMessage(); ui.notice.textContent = "Finding your location…"; ui.notice.hidden = false;
    navigator.geolocation.getCurrentPosition(async (position) => {
      ui.notice.hidden = true;
      const place = {name:"Your location",latitude:position.coords.latitude,longitude:position.coords.longitude,country:""};
      await choosePlace(place);
    }, (error) => {
      ui.notice.hidden = true;
      if (error.code === error.PERMISSION_DENIED) setMessage("Location access was denied. Allow location in your browser settings, or search for a city.");
      else if (error.code === error.POSITION_UNAVAILABLE) setMessage("Your location couldn't be determined. Search for a city instead.");
      else setMessage("Finding your location took too long. Please try again or search for a city.");
    }, {enableHighAccuracy:false,timeout:12000,maximumAge:300000});
  });

  document.querySelectorAll("[data-unit]").forEach((button) => button.setAttribute("aria-pressed",String(button.dataset.unit === state.unit)));
  const saved = localStorage.getItem("weather-city");
  if (saved) {
    try { const place = JSON.parse(saved); if (validPlace(place)) { state.place = place; ui.input.value = place.name; loadForecast(place); } }
    catch { localStorage.removeItem("weather-city"); }
  }
})();

