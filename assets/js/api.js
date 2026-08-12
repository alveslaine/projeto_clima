/**
 * Projeto Clima — api.js
 * JavaScript puro (sem bibliotecas ou frameworks de JS).
 *
 * Fluxo:
 *  1. Geocodificação: converte o nome da cidade em latitude/longitude
 *     (API de Geocodificação da Open-Meteo).
 *  2. Previsão: busca os dados climáticos atuais para essas coordenadas
 *     (API de Forecast da Open-Meteo).
 *  3. Exibe cidade, temperatura, descrição do clima, ícone (Weather Icons)
 *     e a data/hora completa da consulta, além de alternar o tema
 *     dia/noite conforme o horário local da cidade consultada.
 */

// ===== Endpoints da Open-Meteo =====
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// ===== Referências dos elementos do DOM =====
const dom = typeof document === "undefined" ? null : document;
const form = dom?.getElementById("weather-form");
const cityInput = dom?.getElementById("city-input");
const searchBtn = dom?.getElementById("search-btn");

const loadingEl = dom?.getElementById("loading");
const errorEl = dom?.getElementById("error");
const errorMessageEl = dom?.getElementById("error-message");
const resultEl = dom?.getElementById("result");

const weatherIconEl = dom?.getElementById("weather-icon");
const cityNameEl = dom?.getElementById("city-name");
const locationDetailEl = dom?.getElementById("location-detail");
const temperatureEl = dom?.getElementById("temperature");
const weatherDescriptionEl = dom?.getElementById("weather-description");
const queryDatetimeEl = dom?.getElementById("query-datetime");
const feelsLikeEl = dom?.getElementById("feels-like");
const windSpeedEl = dom?.getElementById("wind-speed");
const humidityEl = dom?.getElementById("humidity");

/**
 * Mapa dos "weather codes" (WMO), retornados pela Open-Meteo, para:
 *  - uma descrição em português
 *  - a classe de ícone da biblioteca Weather Icons
 *    (https://erikflowers.github.io/weather-icons/), com variação
 *    dia/noite quando disponível.
 * Referência dos códigos: https://open-meteo.com/en/docs
 */
const WEATHER_CODES = {
  0: { desc: "Céu limpo", icon: { day: "wi-day-sunny", night: "wi-night-clear" } },
  1: { desc: "Predominantemente limpo", icon: { day: "wi-day-sunny-overcast", night: "wi-night-alt-partly-cloudy" } },
  2: { desc: "Parcialmente nublado", icon: { day: "wi-day-cloudy", night: "wi-night-alt-cloudy" } },
  3: { desc: "Nublado", icon: { day: "wi-cloudy", night: "wi-cloudy" } },
  45: { desc: "Neblina", icon: { day: "wi-day-fog", night: "wi-night-fog" } },
  48: { desc: "Neblina com geada", icon: { day: "wi-day-fog", night: "wi-night-fog" } },
  51: { desc: "Garoa leve", icon: { day: "wi-day-sprinkle", night: "wi-night-alt-sprinkle" } },
  53: { desc: "Garoa moderada", icon: { day: "wi-day-sprinkle", night: "wi-night-alt-sprinkle" } },
  55: { desc: "Garoa densa", icon: { day: "wi-day-sprinkle", night: "wi-night-alt-sprinkle" } },
  56: { desc: "Garoa congelante leve", icon: { day: "wi-day-rain-mix", night: "wi-night-alt-rain-mix" } },
  57: { desc: "Garoa congelante densa", icon: { day: "wi-day-rain-mix", night: "wi-night-alt-rain-mix" } },
  61: { desc: "Chuva fraca", icon: { day: "wi-day-rain", night: "wi-night-alt-rain" } },
  63: { desc: "Chuva moderada", icon: { day: "wi-day-rain", night: "wi-night-alt-rain" } },
  65: { desc: "Chuva forte", icon: { day: "wi-day-rain", night: "wi-night-alt-rain" } },
  66: { desc: "Chuva congelante leve", icon: { day: "wi-day-rain-mix", night: "wi-night-alt-rain-mix" } },
  67: { desc: "Chuva congelante forte", icon: { day: "wi-day-rain-mix", night: "wi-night-alt-rain-mix" } },
  71: { desc: "Neve fraca", icon: { day: "wi-day-snow", night: "wi-night-alt-snow" } },
  73: { desc: "Neve moderada", icon: { day: "wi-day-snow", night: "wi-night-alt-snow" } },
  75: { desc: "Neve forte", icon: { day: "wi-day-snow", night: "wi-night-alt-snow" } },
  77: { desc: "Grãos de neve", icon: { day: "wi-snowflake-cold", night: "wi-snowflake-cold" } },
  80: { desc: "Pancadas de chuva fracas", icon: { day: "wi-day-showers", night: "wi-night-alt-showers" } },
  81: { desc: "Pancadas de chuva moderadas", icon: { day: "wi-day-showers", night: "wi-night-alt-showers" } },
  82: { desc: "Pancadas de chuva violentas", icon: { day: "wi-day-storm-showers", night: "wi-night-alt-storm-showers" } },
  85: { desc: "Pancadas de neve fracas", icon: { day: "wi-day-snow", night: "wi-night-alt-snow" } },
  86: { desc: "Pancadas de neve fortes", icon: { day: "wi-day-snow-wind", night: "wi-night-alt-snow-wind" } },
  95: { desc: "Trovoada", icon: { day: "wi-day-thunderstorm", night: "wi-night-alt-thunderstorm" } },
  96: { desc: "Trovoada com granizo leve", icon: { day: "wi-day-storm-showers", night: "wi-night-alt-storm-showers" } },
  99: { desc: "Trovoada com granizo forte", icon: { day: "wi-day-storm-showers", night: "wi-night-alt-storm-showers" } },
};

const DEFAULT_WEATHER_INFO = {
  desc: "Condição desconhecida",
  icon: { day: "wi-day-cloudy", night: "wi-night-alt-cloudy" },
};

/**
 * Retorna { desc, iconClass } para um weather code + indicador dia/noite.
 */
function getWeatherInfo(code, isDay) {
  const info = WEATHER_CODES[code] || DEFAULT_WEATHER_INFO;
  const iconClass = isDay ? info.icon.day : info.icon.night;
  return { desc: info.desc, iconClass };
}

/**
 * Formata a data/hora completa em português, ex:
 * "segunda-feira, 13 de outubro de 2025, 14:32"
 */
function formatFullDateTime(date) {
  const datePart = date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const timePart = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return `${datePart}, ${timePart}`;
}

/**
 * Busca as coordenadas (latitude/longitude) de uma cidade
 * usando a API de Geocodificação da Open-Meteo.
 * Lança erros específicos para cidade inválida/não encontrada.
 */
async function geocodeCity(cityName) {
  const url = `${GEOCODING_URL}?name=${encodeURIComponent(cityName)}&count=1&language=pt&format=json`;

  let response;
  try {
    response = await fetch(url);
  } catch (networkError) {
    throw new Error(
      "Não foi possível conectar à internet para buscar a cidade. Verifique sua conexão."
    );
  }

  if (!response.ok) {
    throw new Error(
      `Falha ao consultar a localização (erro ${response.status}). Tente novamente em instantes.`
    );
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    throw new Error("Cidade não encontrada. Verifique se o nome foi digitado corretamente.");
  }

  const place = data.results[0];

  return {
    latitude: place.latitude,
    longitude: place.longitude,
    name: place.name,
    country: place.country || "",
    admin1: place.admin1 || "",
  };
}

/**
 * Busca os dados climáticos atuais (current) para as coordenadas
 * informadas, usando a API Open-Meteo (forecast).
 * Lança erros específicos para falha da API/rede.
 */
async function fetchCurrentWeather(latitude, longitude) {
  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
    `&timezone=auto`;

  let response;
  try {
    response = await fetch(url);
  } catch (networkError) {
    throw new Error(
      "Não foi possível conectar à internet para buscar o clima. Verifique sua conexão."
    );
  }

  if (!response.ok) {
    throw new Error(
      `A API de previsão do tempo retornou um erro (${response.status}). Tente novamente em instantes.`
    );
  }

  const data = await response.json();

  if (!data.current) {
    throw new Error("Não foi possível obter os dados climáticos atuais para essa cidade.");
  }

  return data.current;
}

/**
 * Orquestra o fluxo completo: geocodifica a cidade e
 * em seguida busca o clima atual daquela localização.
 */
async function getWeatherByCity(cityName) {
  if (typeof cityName !== "string" || !cityName.trim()) {
    throw new Error("Digite o nome de uma cidade.");
  }

  const location = await geocodeCity(cityName.trim());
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

/**
 * Alterna o tema da página (fundo claro/escuro) conforme o
 * indicador "is_day" retornado pela Open-Meteo para a cidade consultada.
 */
function applyDayNightTheme(isDay) {
  document.body.classList.toggle("day-mode", Boolean(isDay));
  document.body.classList.toggle("night-mode", !isDay);
}

function showResult({ location, current }) {
  const isDay = current.is_day === 1;
  const weatherInfo = getWeatherInfo(current.weather_code, isDay);

  applyDayNightTheme(isDay);

  // Ícone: reseta classes antigas da Weather Icons antes de aplicar a nova
  weatherIconEl.className = `result__icon wi ${weatherInfo.iconClass}`;

  cityNameEl.textContent = location.name;

  const detailParts = [location.admin1, location.country].filter(Boolean);
  locationDetailEl.textContent = detailParts.join(", ");

  temperatureEl.textContent = Math.round(current.temperature_2m);
  weatherDescriptionEl.textContent = weatherInfo.desc;

  queryDatetimeEl.textContent = formatFullDateTime(new Date(current.time));

  feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°C`;
  windSpeedEl.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  humidityEl.textContent = `${Math.round(current.relative_humidity_2m)}%`;

  loadingEl.classList.add("hidden");
  errorEl.classList.add("hidden");
  resultEl.classList.remove("hidden");
  searchBtn.disabled = false;
}

// ===== Evento principal do formulário =====

if (form) {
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
    showError(error.message || "Ocorreu um erro inesperado ao buscar o clima. Tente novamente.");
  }
});
}

module.exports = {
  geocodeCity,
  fetchCurrentWeather,
  getWeatherByCity,
};
