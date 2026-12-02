# Garagem em Dia

Um app local para manter os dados do veículo e o histórico de manutenção no mesmo lugar. Cadastre veículos, registre serviços e consulte o gasto acumulado de cada um.

## Rodar localmente

Requer Node.js 22.12 ou superior.

```sh
npm install
npm run dev
```

A interface fica em http://localhost:5173. A API roda em http://localhost:3001 e é acessada pela interface usando o proxy do Vite.

## O que dá para fazer

- Cadastrar veículos com marca, modelo, ano e placa opcional
- Registrar serviço, data, quilometragem, valor e observações
- Ver o total gasto, a quantidade de registros e a manutenção mais recente
- Excluir registros lançados por engano
- Manter os dados em SQLite entre reinicializações

## Produção local

```sh
npm run build
npm start
```

O servidor serve a interface compilada quando ela existe. O banco fica em `server/data/garagem.db`; defina `DATABASE_PATH` para escolher outro local.

Este projeto é pensado para uso local e não tem login nem sincronização entre dispositivos.
