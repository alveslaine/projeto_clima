const { getWeatherByCity, fetchCurrentWeather } = require("../assets/js/api.js");

const location = {
  latitude: -23.55,
  longitude: -46.63,
  name: "São Paulo",
  country: "Brasil",
  admin1: "São Paulo",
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

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

describe("API de clima", () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("Nome de cidade válido retorna localização e dados meteorológicos", async () => {
    fetch
      .mockResolvedValueOnce(response({ results: [location] }))
      .mockResolvedValueOnce(response({ current }));

    await expect(getWeatherByCity("São Paulo")).resolves.toEqual({ location, current });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toContain("name=S%C3%A3o%20Paulo");
  });

  test("Nome de cidade inexistente lança exceção tratada", async () => {
    fetch.mockResolvedValueOnce(response({ results: [] }));

    await expect(getWeatherByCity("Cidade Inventada")).rejects.toThrow(
      "Cidade não encontrada"
    );
  });

  test("Entrada vazia retorna erro de validação sem chamar a API", async () => {
    await expect(getWeatherByCity("   ")).rejects.toThrow("Digite o nome de uma cidade.");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("Falha da API gera resposta adequada", async () => {
    fetch.mockRejectedValueOnce(new Error("Network error"));

    await expect(getWeatherByCity("Recife")).rejects.toThrow(
      "Não foi possível conectar à internet para buscar a cidade"
    );
  });

  test("Limite de requisições excedido (429) é informado", async () => {
    fetch.mockResolvedValueOnce(response({ results: [location] }))
      .mockResolvedValueOnce(response({}, 429));

    await expect(getWeatherByCity("São Paulo")).rejects.toThrow(
      "A API de previsão do tempo retornou um erro (429)"
    );
  });

  test("Conexão lenta ainda resolve quando a API responde", async () => {
    jest.useFakeTimers();
    fetch.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve(response({ current })), 500))
    );

    const weatherPromise = fetchCurrentWeather(-23.55, -46.63);
    await jest.advanceTimersByTimeAsync(500);
    await expect(weatherPromise).resolves.toEqual(current);
    jest.useRealTimers();
  });

  test("Formato JSON inesperado sem current lança exceção tratada", async () => {
    fetch.mockResolvedValueOnce(response({ hourly: {} }));

    await expect(fetchCurrentWeather(-23.55, -46.63)).rejects.toThrow(
      "Não foi possível obter os dados climáticos atuais"
    );
  });
});
