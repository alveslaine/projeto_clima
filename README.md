# Projeto Clima
Aplicação web desenvolvida com HTML, CSS e JavaScript puro para consultar
condições climáticas de uma cidade utilizando a API pública Open-Meteo.

A aplicação permite consultar temperatura, sensação térmica, vento,
umidade, condição climática e previsão para os próximos cinco dias.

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

## Funcionalidades
- Consulta do clima por cidade.
- Exibição da temperatura atual.
- Sensação térmica.
- Velocidade do vento.
- Umidade relativa do ar.
- Condição climática e ícones.
- Previsão dos próximos cinco dias.
- Comparação entre múltiplas cidades.
- Tema visual de dia e noite.
- Tratamento de erros de entrada, rede e API.
- Cache temporário das consultas.
- Alertas de privacidade e licenciamento.
- Testes automatizados com Jest.

## Exceções tratadas
- nome de cidade vazio;
- cidade inexistente;
- falha de rede;
- resposta HTTP inválida, inclusive limite de requisições (`429`);
- resposta JSON sem dados atuais de clima.

## Tecnologias
- HTML5
- CSS3
- JavaScript
- Node.js
- Jest
- Open-Meteo API
- Weather Icons
- Google Fonts

## Atualizacao do horario
Depois de uma consulta bem-sucedida, o horario exibido parte de `current.time` retornado pela API e avanca a cada minuto. Ao pesquisar outra cidade, o temporizador anterior e cancelado antes de iniciar o novo horario.

## Funcionalidades adicionais

### Previsao de cinco dias

A consulta solicita `temperature_2m_min` e `temperature_2m_max` para os proximos cinco dias. A interface cria uma lista com as temperaturas minimas e maximas diarias.
Os resultados sao consultados em paralelo e apresentados em cartoes. Se uma das cidades falhar, as demais continuam sendo exibidas.
Para organizar os cartoes visualmente, inclua no CSS do projeto:

```css
.comparison__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
}
```

## Melhorias futuras
- Separar as consultas à API da manipulação do DOM.
- Criar uma única função para `fetch`, status HTTP e conversão de JSON.
- Usar `AbortController` para timeout real.
- Validar o formato completo das respostas da API antes de renderizar a tela.
