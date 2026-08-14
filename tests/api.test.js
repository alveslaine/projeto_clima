const {
  clearWeatherCache,
  fetchCurrentWeather,
  getWeatherByCity,
  getWeatherForCities,
} = require("../assets/js/api.js");

const location = {
  latitude: -23.55,
  longitude: -46.63,
  name: "Sao Paulo",
  country: "Brasil",
  admin1: "Sao Paulo",
};

const current = {
  temperature_2m: 25,
  apparent_temperature: 26,
  relative_humidity_2m: 60,
  wind_speed_10m: 12,
  weather_code: 1,
  is_day: 1,
  time: "2026-08-12T12:00",
};

const forecast = {
  time: ["2026-08-12", "2026-08-13", "2026-08-14", "2026-08-15", "2026-08-16"],
  temperature_2m_max: [28, 29, 30, 27, 26],
  temperature_2m_min: [18, 19, 20, 17, 16],
};

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

const mockWeatherRequest = (place = location) => {
  fetch
    .mockResolvedValueOnce(response({ results: [place] }))
    .mockResolvedValueOnce(response({ current, daily: forecast }));
};

describe("API de clima", () => {
  beforeEach(() => {
    clearWeatherCache();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("cidade valida retorna localizacao, clima e previsao de cinco dias", async () => {
    mockWeatherRequest();

    await expect(getWeatherByCity("Sao Paulo")).resolves.toEqual({ location, current, forecast });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toContain("name=Sao%20Paulo");
    expect(fetch.mock.calls[1][0]).toContain("forecast_days=5");
  });

  test("cidade inexistente lanca excecao tratada", async () => {
    fetch.mockResolvedValueOnce(response({ results: [] }));
    await expect(getWeatherByCity("Cidade Inventada")).rejects.toThrow("Cidade");
  });

  test("entrada vazia retorna erro de validacao sem chamar a API", async () => {
    await expect(getWeatherByCity("   ")).rejects.toThrow("Digite o nome de uma cidade.");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("falha de rede da API gera resposta adequada", async () => {
    fetch.mockRejectedValueOnce(new Error("Network error"));
    await expect(getWeatherByCity("Recife")).rejects.toThrow("internet");
  });

  test("limite de requisicoes excedido (429) e informado", async () => {
    fetch.mockResolvedValueOnce(response({ results: [location] }))
      .mockResolvedValueOnce(response({}, 429));
    await expect(getWeatherByCity("Sao Paulo")).rejects.toThrow("Limite de consultas");
  });

  test("conexao lenta ainda resolve quando a API responde", async () => {
    jest.useFakeTimers();
    fetch.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve(response({ current, daily: forecast })), 500))
    );

    const weatherPromise = fetchCurrentWeather(-23.55, -46.63);
    await jest.advanceTimersByTimeAsync(500);
    await expect(weatherPromise).resolves.toEqual(current);
  });

  test("formato JSON inesperado sem current lanca excecao tratada", async () => {
    fetch.mockResolvedValueOnce(response({ hourly: {} }));
    await expect(fetchCurrentWeather(-23.55, -46.63)).rejects.toThrow("dados");
  });

  test("reutiliza o cache para a mesma cidade sem nova chamada", async () => {
    mockWeatherRequest();
    await getWeatherByCity("Sao Paulo");
    await expect(getWeatherByCity(" sao paulo ")).resolves.toEqual({ location, current, forecast });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("consulta varias cidades e preserva o erro individual", async () => {
    const rio = { ...location, name: "Rio de Janeiro", latitude: -22.9 };
    fetch.mockImplementation((url) => {
      if (url.includes("geocoding-api")) {
        if (url.includes("Inexistente")) return Promise.resolve(response({ results: [] }));
        return Promise.resolve(response({ results: [url.includes("Rio") ? rio : location] }));
      }
      return Promise.resolve(response({ current, daily: forecast }));
    });

    const results = await getWeatherForCities(["Sao Paulo", "Inexistente", "Rio de Janeiro"]);
    expect(results).toHaveLength(3);
    expect(results[0].weather.location.name).toBe("Sao Paulo");
    expect(results[1].error).toContain("Cidade");
    expect(results[2].weather.location.name).toBe("Rio de Janeiro");
  });
});
