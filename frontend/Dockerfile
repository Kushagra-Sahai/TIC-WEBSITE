FROM node:22-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN npm install --legacy-peer-deps --ignore-scripts
COPY . .
RUN npm run build
FROM nginx:1.27-alpine
COPY deploy-nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
