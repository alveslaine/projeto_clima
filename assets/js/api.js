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

let queryClockTimerId = null;
const WEATHER_CACHE_PREFIX = "projeto-clima:";
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const memoryCache = new Map();

function getCacheKey(cityName) {
  return `${WEATHER_CACHE_PREFIX}${cityName.trim().toLocaleLowerCase("pt-BR")}`;
}

function getStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * @param {string} cityName - Nome da cidade usado como chave do cache.
 * @returns {{location: Object, current: Object, forecast: Object}|null} Dados recentes ou `null`.
 */
function getCachedWeather(cityName) {
  const key = getCacheKey(cityName);
  const storage = getStorage();
  let entry = memoryCache.get(key);

  if (!entry && storage) {
    try {
      entry = JSON.parse(storage.getItem(key));
    } catch {
      storage.removeItem(key);
    }
  }

  if (!entry || Date.now() - entry.cachedAt >= WEATHER_CACHE_TTL_MS) {
    memoryCache.delete(key);
    storage?.removeItem(key);
    return null;
  }

  return entry.weather;
}

/**
 * @param {string} cityName - Nome da cidade usado como chave do cache.
 * @param {{location: Object, current: Object, forecast: Object}} weather - Dados a armazenar.
 * @returns {void}
 */
function setCachedWeather(cityName, weather) {
  const key = getCacheKey(cityName);
  const entry = { cachedAt: Date.now(), weather };
  memoryCache.set(key, entry);

  try {
    getStorage()?.setItem(key, JSON.stringify(entry));
  } catch {
    // O cache em memoria continua funcionando se o Local Storage estiver indisponivel.
  }
}

/** @returns {void} Remove todos os dados meteorologicos mantidos em cache. */
function clearWeatherCache() {
  memoryCache.clear();
  const storage = getStorage();
  if (!storage) return;

  Object.keys(storage)
    .filter((key) => key.startsWith(WEATHER_CACHE_PREFIX))
    .forEach((key) => storage.removeItem(key));
}

/**
 * Retorna { desc, iconClass } para um weather code + indicador dia/noite.
 */
/**
 * @param {number} code - Código meteorológico WMO.
 * @param {boolean} isDay - Indica se é dia na localização.
 * @returns {{desc: string, iconClass: string}} Descrição e classe CSS do ícone.
 * @example
 * getWeatherInfo(61, true); // { desc: "Chuva fraca", iconClass: "wi-day-rain" }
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
/**
 * @param {Date} date - Data válida a ser formatada.
 * @returns {string} Data e hora completas no formato pt-BR.
 * @throws {RangeError} Quando `date` não representa uma data válida.
 * @example
 * formatFullDateTime(new Date("2025-10-13T14:32:00"));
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
/**
 * @param {string} cityName - Nome da cidade a geocodificar.
 * @returns {Promise<{latitude: number, longitude: number, name: string, country: string, admin1: string}>} Localização encontrada.
 * @throws {Error} Em falhas de rede, HTTP ou cidade não encontrada.
 * @example
 * const location = await geocodeCity("São Paulo");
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

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("A resposta de localizacao recebida da API e invalida.");
  }

  if (!data.results || data.results.length === 0) {
    throw new Error("Cidade não encontrada. Verifique se o nome foi digitado corretamente.");
  }

  const place = data.results[0];

  if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
    throw new Error("A localizacao retornada pela API nao possui coordenadas validas.");
  }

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
/**
 * @param {number} latitude - Latitude da localização.
 * @param {number} longitude - Longitude da localização.
 * @returns {Promise<Object>} Objeto `current` retornado pela Open-Meteo.
 * @throws {Error} Em falhas de rede, HTTP ou JSON sem `current`.
 * @example
 * const current = await fetchCurrentWeather(-23.55, -46.63);
 */
async function fetchWeatherBundle(latitude, longitude) {
  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
    `&daily=temperature_2m_max,temperature_2m_min,weather_code&forecast_days=5&timezone=auto`;

  let response;
  try {
    response = await fetch(url);
  } catch (networkError) {
    throw new Error(
      "Não foi possível conectar à internet para buscar o clima. Verifique sua conexão."
    );
  }

  if (response.status === 429) {
    throw new Error("Limite de consultas atingido. Tente novamente em alguns minutos.");
  }

  if (!response.ok) {
    throw new Error(
      `A API de previsão do tempo retornou um erro (${response.status}). Tente novamente em instantes.`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("A resposta de clima recebida da API e invalida.");
  }

  if (!data.current || typeof data.current !== "object" || !data.daily) {
    throw new Error("Não foi possível obter os dados climáticos atuais para essa cidade.");
  }

  return { current: data.current, forecast: data.daily };
}

/**
 * Busca somente as condicoes atuais; util para consumidores que nao precisam da previsao.
 *
 * @param {number} latitude - Latitude da localizacao.
 * @param {number} longitude - Longitude da localizacao.
 * @returns {Promise<Object>} Condicoes atuais retornadas pela Open-Meteo.
 */
async function fetchCurrentWeather(latitude, longitude) {
  const { current } = await fetchWeatherBundle(latitude, longitude);
  return current;
}

/**
 * Orquestra o fluxo completo: geocodifica a cidade e
 * em seguida busca o clima atual daquela localização.
 */
/**
 * @param {string} cityName - Nome da cidade; espaços nas extremidades são removidos.
 * @returns {Promise<{location: Object, current: Object}>} Localização e clima atual.
 * @throws {Error} Quando o nome é vazio, a cidade não existe ou a API falha.
 * @example
 * const weather = await getWeatherByCity("São Paulo");
 * console.log(weather.current.temperature_2m);
 */
async function getWeatherByCity(cityName) {
  if (typeof cityName !== "string" || !cityName.trim()) {
    throw new Error("Digite o nome de uma cidade.");
  }

  const normalizedCityName = cityName.trim();
  const cachedWeather = getCachedWeather(normalizedCityName);
  if (cachedWeather) return cachedWeather;

  const location = await geocodeCity(normalizedCityName);
  const { current, forecast } = await fetchWeatherBundle(location.latitude, location.longitude);
  const weather = { location, current, forecast };
  setCachedWeather(normalizedCityName, weather);
  return weather;
}

/**
 * Consulta varias cidades em paralelo. Cada resultado conserva seu proprio erro.
 *
 * @param {string[]} cityNames - Cidades a consultar.
 * @returns {Promise<Array<{city: string, weather?: Object, error?: string}>>} Resultado por cidade.
 */
async function getWeatherForCities(cityNames) {
  if (!Array.isArray(cityNames) || cityNames.length === 0) {
    throw new Error("Informe ao menos uma cidade.");
  }

  const cities = cityNames.map((city) => String(city).trim()).filter(Boolean);
  if (!cities.length) throw new Error("Informe ao menos uma cidade valida.");

  const results = await Promise.allSettled(cities.map((city) => getWeatherByCity(city)));
  return results.map((result, index) =>
    result.status === "fulfilled"
      ? { city: cities[index], weather: result.value }
      : { city: cities[index], error: result.reason.message }
  );
}

// ===== Funções de controle da interface (UI) =====

/** @returns {void} Exibe o estado de carregamento na interface. */
function showLoading() {
  if (queryClockTimerId) {
    clearInterval(queryClockTimerId);
    queryClockTimerId = null;
  }

  loadingEl.classList.remove("hidden");
  errorEl.classList.add("hidden");
  resultEl.classList.add("hidden");
  searchBtn.disabled = true;
}

/**
 * @param {string} message - Mensagem apresentada ao usuário.
 * @returns {void}
 */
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
/**
 * @param {boolean|number} isDay - Valor verdadeiro ou 1 para tema diurno.
 * @returns {void}
 */
function applyDayNightTheme(isDay) {
  document.body.classList.toggle("day-mode", Boolean(isDay));
  document.body.classList.toggle("night-mode", !isDay);
}

/**
 * Atualiza o horario exibido a partir do horario retornado pela API.
 * O temporizador anterior e cancelado para evitar multiplas atualizacoes.
 *
 * @param {string} apiTime - Horario local ISO retornado pela Open-Meteo.
 * @returns {void}
 */

function startQueryClock() {
  if (queryClockTimerId) {
    clearInterval(queryClockTimerId);
    queryClockTimerId = null;
  }

  const updateClock = () => {
    const currentTime = new Date();
    queryDatetimeEl.textContent = formatFullDateTime(currentTime);
  };

  updateClock();
  queryClockTimerId = setInterval(updateClock, 60 * 1000);
}

function removeDynamicContent() {
  dom?.getElementById("daily-forecast")?.remove();
  dom?.getElementById("cities-comparison")?.remove();
}

/**
 * Exibe a previsao diaria de cinco dias abaixo do resultado atual.
 *
 * @param {{time: string[], temperature_2m_max: number[], temperature_2m_min: number[]}} forecast - Previsao diaria.
 * @returns {void}
 */

function renderForecast(forecast) {
  if (!resultEl || !forecast?.time) return;

  dom?.getElementById("daily-forecast")?.remove();

  const section = dom.createElement("section");
  section.id = "daily-forecast";
  section.className = "forecast";

  section.innerHTML = `
    <div class="forecast-header">
      <span>Previsão</span>
      <h3>Próximos 5 dias</h3>
    </div>
  `;

  const list = dom.createElement("ul");
  list.className = "forecast__list";

  forecast.time.forEach((date, index) => {
    const item = dom.createElement("li");
    item.className = "forecast__card";

    const dateObj = new Date(`${date}T12:00:00`);

    const weekday = dateObj.toLocaleDateString("pt-BR", {
      weekday: "long"
    });

    const formattedDate = dateObj.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long"
    });

    const weatherCode = forecast.weather_code?.[index] ?? 0;
    const weatherInfo = getWeatherInfo(weatherCode, true);

    const minTemp = Math.round(
      forecast.temperature_2m_min[index]
    );

    const maxTemp = Math.round(
      forecast.temperature_2m_max[index]
    );

    item.innerHTML = `
      <div class="forecast__info">
        <strong>${weekday}</strong>
        <span>${formattedDate}</span>
        <small>${weatherInfo.desc}</small>
      </div>

      <div class="forecast__icon">
        <i class="wi ${weatherInfo.iconClass}"></i>
      </div>

      <div class="forecast__temperatures">
        <span class="max">▲ ${maxTemp}°</span>
        <span class="min">▼ ${minTemp}°</span>
      </div>
    `;

    list.appendChild(item);
  });

  section.appendChild(list);
  resultEl.appendChild(section);
}

/**
 * Exibe os dados atuais de varias cidades em cartoes lado a lado.
 *
 * @param {Array<{city: string, weather?: Object, error?: string}>} results - Resultados de `getWeatherForCities`.
 * @returns {void}
 */
function showComparison(results) {
  if (!resultEl) return;
  removeDynamicContent();
  const section = dom.createElement("section");
  section.id = "cities-comparison";
  section.className = "comparison";
  section.innerHTML = "<h2>Comparacao entre cidades</h2>";

  const grid = dom.createElement("div");
  grid.className = "comparison__grid";
  results.forEach(({ city, weather, error }) => {
    const card = dom.createElement("article");
    card.className = "comparison__card";
    const title = dom.createElement("h3");
    title.textContent = error ? city : weather.location.name;
    const details = dom.createElement("p");
    details.textContent = error
      ? error
      : `${Math.round(weather.current.temperature_2m)} C - Min ${Math.round(weather.forecast.temperature_2m_min[0])} C | Max ${Math.round(weather.forecast.temperature_2m_max[0])} C`;
    card.append(title, details);
    grid.appendChild(card);
  });

  section.appendChild(grid);
  resultEl.appendChild(section);
  loadingEl.classList.add("hidden");
  errorEl.classList.add("hidden");
  resultEl.classList.remove("hidden");
  searchBtn.disabled = false;
}

/**
 * @param {{location: Object, current: Object}} weatherData - Dados retornados por `getWeatherByCity`.
 * @returns {void}
 */
function showResult({ location, current, forecast }) {
  removeDynamicContent();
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

  startQueryClock();

  feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°C`;
  windSpeedEl.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  humidityEl.textContent = `${Math.round(current.relative_humidity_2m)}%`;
  renderForecast(forecast);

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
    const cities = city.split(",").map((item) => item.trim()).filter(Boolean);
    if (cities.length > 1) {
      showComparison(await getWeatherForCities(cities));
    } else {
      showResult(await getWeatherByCity(city));
    }
  } catch (error) {
    showError(error.message || "Ocorreu um erro inesperado ao buscar o clima. Tente novamente.");
  }
  });
}

module.exports = {
  geocodeCity,
  fetchCurrentWeather,
  fetchWeatherBundle,
  getWeatherByCity,
  getWeatherForCities,
  getCachedWeather,
  clearWeatherCache,
};

