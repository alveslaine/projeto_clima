# Projeto Clima

Aplicação em JavaScript puro que consulta a Open-Meteo para mostrar as condições climáticas atuais de uma cidade.

## Instalação e testes

```bash
npm install
npm test
```

Os testes usam mocks de `fetch`; nenhuma requisição real é feita à Open-Meteo.

## Uso da API

Se o arquivo estiver em `assets/js/api.js`:

```js
const { getWeatherByCity } = require("./assets/js/api.js");

async function consultarClima() {
  try {
    const { location, current } = await getWeatherByCity("São Paulo");
    console.log(`${location.name}: ${current.temperature_2m}°C`);
  } catch (error) {
    console.error(error.message);
  }
}
```

## Funções

- `geocodeCity(cityName)`: busca coordenadas e dados da localização.
- `fetchCurrentWeather(latitude, longitude)`: obtém as condições atuais.
- `getWeatherByCity(cityName)`: combina as duas consultas e valida o nome da cidade.

Os comentários JSDoc de `api.js` descrevem parâmetros, retornos, exceções e exemplos de uso. Editores como VS Code os exibem ao passar o cursor sobre as funções.

## Exceções tratadas

- nome de cidade vazio;
- cidade inexistente;
- falha de rede;
- resposta HTTP inválida, inclusive limite de requisições (`429`);
- resposta JSON sem dados atuais de clima.

## Atualizacao do horario

Depois de uma consulta bem-sucedida, o horario exibido parte de `current.time` retornado pela API e avanca a cada minuto. Ao pesquisar outra cidade, o temporizador anterior e cancelado antes de iniciar o novo horario.

## Melhorias futuras

- Separar as consultas à API da manipulação do DOM.
- Criar uma única função para `fetch`, status HTTP e conversão de JSON.
- Usar `AbortController` para timeout real.
- Validar o formato completo das respostas da API antes de renderizar a tela.
