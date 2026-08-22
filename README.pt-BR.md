# Gestão de frota / Angular

[Read in English](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Grátis](https://img.shields.io/badge/pre%C3%A7o-gr%C3%A1tis-brightgreen)

Um gestor de frota feito em Angular 19, TypeScript e Tailwind CSS v4, para quem roda com veículo próprio: veículos com documentos e seguro, motoristas com CNH e pontuação, viagens com checklist de saída e chegada, manutenção com plano preventivo por quilometragem e por data, abastecimentos e multas. O consumo é calculado entre tanques cheios — abastecimento parcial não fecha a conta, acumula até o próximo cheio — e o custo por km vem de manutenção, combustível e multas sobre o que foi realmente rodado. O alerta de preventiva diz qual condição disparou, quilometragem ou data, e por quanto. O hodômetro nunca anda para trás: lançamento abaixo da leitura atual é recusado com os dois números na tela. Vinte e dois veículos, dezesseis motoristas e meses de lançamentos vêm como dados de exemplo, persistidos em `localStorage`, sem backend nenhum.

Prévia ao vivo: https://template.dev.br/preview/fleet-angular/

## Telas incluídas

15 telas, cobrindo o site público e a área autenticada:

- Início: os números da operação, o que o sistema controla, como funciona, depoimentos e planos
- Recursos: manutenção preventiva, custo por km, checklist de viagem e multas, cada um com seu detalhe
- A frota: os tipos de veículo atendidos — leve, utilitário, caminhão, ônibus — com especificações
- Preços: planos por número de veículos, com comparativo e FAQ
- Contato: formulário de contato validado
- Login e Registro: telas de autenticação em layout próprio
- Visão geral: veículos ativos, em manutenção, custo por km, consumo médio, gráfico de custo por categoria, manutenções vencendo e multas em aberto
- Veículos: tabela com busca e filtros por tipo e situação, com placa, modelo, ano, hodômetro e motorista atual
- Veículo: cinco abas — ficha, manutenção, abastecimento, viagens e multas
- Motoristas: CRUD com CNH, categoria, vencimento, pontuação e veículo vinculado
- Viagens: origem, destino, km rodado, motorista, veículo e os checklists de saída e chegada
- Manutenção: ordens abertas e o plano preventivo por km e por data, com custo e oficina
- Abastecimento: lançamentos com litros, valor, posto e hodômetro, com o consumo calculado
- Configurações: perfil, empresa, alertas em quilômetros e dias, tema e idioma
- Não encontrado: página 404

## Stack

- Angular 19 com componentes standalone e signals
- Tailwind CSS v4 compilado pelo Tailwind CLI em `src/styles.tw.css`
- `@angular/service-worker` para o PWA instalável
- Angular Router com `loadComponent` lazy e guard `CanActivateFn`
- Transloco 8 para as traduções (en, es, pt-BR)
- ApexCharts 5 via ng-apexcharts
- RxJS 7.8

## Requisitos

- Node.js 18 ou mais novo
- npm

## Como rodar

```bash
npm install
npm start
```

O script `start` compila o CSS do Tailwind e então roda `ng serve`. A autenticação é simulada num store com signals, então não há backend. Credenciais de demonstração:

- `gestor@rodagem.com` / `demo123`

Qualquer e-mail e senha não vazios entram; o par acima é a conta sugerida na tela de login e a dona dos dados de exemplo.

## Build de produção

```bash
npm run build
```

Compila o CSS e depois o bundle do Angular em `dist/`.

## Estrutura do projeto

```
src/app/
├── components/{app,layout,fl,ui}/
├── core/              data, services, guards, page-title
├── pages/{public,app}/
└── app.routes.ts
public/assets/i18n/   en.json, es.json, pt-BR.json
```

## Tema e customização

O Tailwind CSS v4 é configurado em CSS, não em arquivo de configuração JavaScript. A folha de estilo importa o Tailwind, declara a variante dark e define os tokens dentro de `@theme`: a fonte Outfit, breakpoints extras e a rampa de cor da marca (`--color-brand-25` até `--color-brand-950`). Os tokens semânticos de superfície usam o prefixo `--tx-`. O dark mode é uma classe no elemento raiz, alternada em runtime e persistida. Tipos de veículo, itens de manutenção e códigos de multa são dados, então estender qualquer um é mudança de dado, não de template.

## Internacionalização

O template vem com três idiomas: inglês, espanhol e português do Brasil. O idioma do navegador é detectado no primeiro acesso e o seletor do cabeçalho guarda a escolha. Os plurais seguem as regras CLDR do idioma ativo, então as contagens saem certas nos três. Datas, moeda e durações são formatadas por idioma.

## O mesmo sistema em outras tecnologias

O mesmo sistema existe em cinco tecnologias, com as mesmas telas e a mesma identidade visual, e todas são gratuitas:

- React 19: https://github.com/danilo62x/fleet-react
- Vue 3.5: https://github.com/danilo62x/fleet-vue3
- Laravel 11 + Blade: https://github.com/danilo62x/fleet-laravel
- HTML estático: https://github.com/danilo62x/fleet-html

O catálogo completo, de templates grátis e pagos, está em https://template.dev.br

## Apoie este projeto

Este template é gratuito e licenciado sob MIT. Se ele te poupou tempo, você pode apoiar o trabalho com uma doação em https://template.dev.br/doar?template=fleet-angular

## Licença

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
