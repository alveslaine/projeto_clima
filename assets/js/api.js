/**
 * Projeto Clima — api.js
 * JavaScript puro (sem bibliotecas ou frameworks).
 *
 * Responsabilidades deste arquivo:
 *  1. Converter o nome da cidade digitada em coordenadas (latitude/longitude)
 *     usando a API de Geocodificação da Open-Meteo.
 *  2. Buscar os dados climáticos atuais na API Open-Meteo (forecast).
 *  3. Tratar e exibir esses dados na interface (DOM).
 */

// ===== Endpoints da Open-Meteo =====
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// ===== Referências dos elementos do DOM =====
const form = document.getElementById("weather-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");

const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");
const errorMessageEl = document.getElementById("error-message");
const resultEl = document.getElementById("result");

const weatherIconEl = document.getElementById("weather-icon");
const cityNameEl = document.getElementById("city-name");
const locationDetailEl = document.getElementById("location-detail");
const temperatureEl = document.getElementById("temperature");
const weatherDescriptionEl = document.getElementById("weather-description");
const feelsLikeEl = document.getElementById("feels-like");
const windSpeedEl = document.getElementById("wind-speed");
const updatedAtEl = document.getElementById("updated-at");

/**
 * Mapa dos "weather codes" (WMO) retornados pela Open-Meteo
 * para uma descrição em português e um ícone (emoji).
 * Referência: https://open-meteo.com/en/docs (WMO Weather interpretation codes)
 */
const WEATHER_CODES = {
  0: { desc: "Céu limpo", icon: "☀️" },
  1: { desc: "Predominantemente limpo", icon: "🌤️" },
  2: { desc: "Parcialmente nublado", icon: "⛅" },
  3: { desc: "Nublado", icon: "☁️" },
  45: { desc: "Neblina", icon: "🌫️" },
  48: { desc: "Neblina com geada", icon: "🌫️" },
  51: { desc: "Garoa leve", icon: "🌦️" },
  53: { desc: "Garoa moderada", icon: "🌦️" },
  55: { desc: "Garoa densa", icon: "🌦️" },
  56: { desc: "Garoa congelante leve", icon: "🌧️" },
  57: { desc: "Garoa congelante densa", icon: "🌧️" },
  61: { desc: "Chuva fraca", icon: "🌧️" },
  63: { desc: "Chuva moderada", icon: "🌧️" },
  65: { desc: "Chuva forte", icon: "🌧️" },
  66: { desc: "Chuva congelante leve", icon: "🌧️" },
  67: { desc: "Chuva congelante forte", icon: "🌧️" },
  71: { desc: "Neve fraca", icon: "🌨️" },
  73: { desc: "Neve moderada", icon: "🌨️" },
  75: { desc: "Neve forte", icon: "❄️" },
  77: { desc: "Grãos de neve", icon: "❄️" },
  80: { desc: "Pancadas de chuva fracas", icon: "🌦️" },
  81: { desc: "Pancadas de chuva moderadas", icon: "🌧️" },
  82: { desc: "Pancadas de chuva violentas", icon: "⛈️" },
  85: { desc: "Pancadas de neve fracas", icon: "🌨️" },
  86: { desc: "Pancadas de neve fortes", icon: "❄️" },
  95: { desc: "Trovoada", icon: "⛈️" },
  96: { desc: "Trovoada com granizo leve", icon: "⛈️" },
  99: { desc: "Trovoada com granizo forte", icon: "⛈️" },
};

/**
 * Retorna a descrição/ícone de um weather code.
 * Se o código não estiver mapeado, retorna um valor padrão.
 */
function getWeatherInfo(code) {
  return WEATHER_CODES[code] || { desc: "Condição desconhecida", icon: "🌡️" };
}

/**
 * Busca as coordenadas (latitude/longitude) de uma cidade
 * usando a API de Geocodificação da Open-Meteo.
 */
async function geocodeCity(cityName) {
  const url = `${GEOCODING_URL}?name=${encodeURIComponent(cityName)}&count=1&language=pt&format=json`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Falha ao buscar a localização da cidade.");
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    throw new Error("Cidade não encontrada. Verifique o nome digitado.");
  }

  const place = data.results[0];

  return {
    latitude: place.latitude,
    longitude: place.longitude,
    name: place.name,
    country: place.country || "",
    admin1: place.admin1 || "", // estado/região, quando existir
  };
}

/**
 * Busca os dados climáticos atuais (current_weather) para
 * as coordenadas informadas, usando a API Open-Meteo (forecast).
 */
async function fetchCurrentWeather(latitude, longitude) {
  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,apparent_temperature,wind_speed_10m,weather_code` +
    `&timezone=auto`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Falha ao buscar os dados climáticos.");
  }

  const data = await response.json();

  if (!data.current) {
    throw new Error("Não foi possível obter os dados climáticos atuais.");
  }

  return data.current;
}

/**
 * Orquestra o fluxo completo: geocodifica a cidade e
 * em seguida busca o clima atual daquela localização.
 */
async function getWeatherByCity(cityName) {
  const location = await geocodeCity(cityName);
  const current = await fetchCurrentWeather(location.latitude, location.longitude);

  return { location, current };
}

// ===== Funções de controle da interface (UI) =====

function showLoading() {
  loadingEl.classList.remove("hidden");
  errorEl.classList.add("hidden");
  resultEl.classList.add("hidden");
  searchBtn.disabled = true;
}

function showError(message) {
  loadingEl.classList.add("hidden");
  resultEl.classList.add("hidden");
  errorEl.classList.remove("hidden");
  errorMessageEl.textContent = message;
  searchBtn.disabled = false;
}

function showResult({ location, current }) {
  const weatherInfo = getWeatherInfo(current.weather_code);

  weatherIconEl.textContent = weatherInfo.icon;
  cityNameEl.textContent = location.name;

  const detailParts = [location.admin1, location.country].filter(Boolean);
  locationDetailEl.textContent = detailParts.join(", ");

  temperatureEl.textContent = Math.round(current.temperature_2m);
  weatherDescriptionEl.textContent = weatherInfo.desc;

  feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°C`;
  windSpeedEl.textContent = `${Math.round(current.wind_speed_10m)} km/h`;

  const updatedTime = new Date(current.time);
  updatedAtEl.textContent = updatedTime.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  loadingEl.classList.add("hidden");
  errorEl.classList.add("hidden");
  resultEl.classList.remove("hidden");
  searchBtn.disabled = false;
}

// ===== Evento principal do formulário =====

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const city = cityInput.value.trim();

  if (!city) {
    showError("Digite o nome de uma cidade.");
    return;
  }

  showLoading();

  try {
    const weatherData = await getWeatherByCity(city);
    showResult(weatherData);
  } catch (error) {
    showError(error.message || "Ocorreu um erro ao buscar o clima. Tente novamente.");
  }
});