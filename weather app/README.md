# Weather

A responsive, single-page weather app built with HTML, CSS, and vanilla JavaScript. It uses Open-Meteo and requires no API key or build step.

## Run it

Open `index.html` in a modern browser, or serve this folder with any local static web server. A local server is recommended if your browser restricts network requests from `file://` pages. The browser needs an internet connection to load forecasts. Location access is optional.

## API endpoints

- City search: `https://geocoding-api.open-meteo.com/v1/search` (up to five matches)
- Forecast: `https://api.open-meteo.com/v1/forecast` (current conditions, 24 hourly values, and seven daily values; temperatures requested in Celsius)

The app converts temperatures on the client when Fahrenheit is selected. Wind speed is shown in km/h.

## Known limitations

- Forecast availability and update cadence depend on Open-Meteo and its upstream weather models.
- The geolocation forecast is labeled “Your location”; reverse geocoding is not requested.
- City matching depends on the geocoding service. Choose a suggestion to disambiguate duplicate city names.
- Opening the file directly may be blocked from making API requests by some browser configurations; use a local static server if that happens.
