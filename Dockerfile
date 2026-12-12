FROM node:22-alpine
WORKDIR /app
COPY web/ web/
COPY server.mjs core.js llms.txt LICENSE ./
ENV HOST=0.0.0.0 PORT=4173
USER node
EXPOSE 4173
CMD ["node","server.mjs"]
