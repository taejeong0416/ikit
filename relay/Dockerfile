FROM node:22-alpine
RUN apk add --no-cache libgcc libstdc++ ripgrep && npm install -g @anthropic-ai/claude-code@2.1.355 && npm cache clean --force
ENV USE_BUILTIN_RIPGREP=0 DISABLE_AUTOUPDATER=1 CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1
WORKDIR /relay
COPY server.mjs prompt.mjs try.mjs ./
USER node
CMD ["node", "server.mjs"]
