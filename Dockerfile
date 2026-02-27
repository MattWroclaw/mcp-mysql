# ---- Stage 1: Base ----
FROM node:20-alpine

# set workdir
WORKDIR /app

# kopiujemy package.json i package-lock.json
COPY package*.json ./

# instalujemy zależności
RUN npm install --omit=dev

# kopiujemy resztę kodu
COPY . .

# expose port dla transportu HTTP (jeśli użyjesz HTTP)
EXPOSE 4001

# uruchom MCP server
CMD ["node", "server.js"]