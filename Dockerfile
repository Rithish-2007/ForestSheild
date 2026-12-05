FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python geospatial & ML dependencies in an isolated venv
COPY services/geospatial/requirements.txt /app/services/geospatial/requirements.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r /app/services/geospatial/requirements.txt

# Copy geospatial Python package
COPY services/geospatial /app/services/geospatial

# Install NestJS dependencies (including devDependencies for nest build) and compile
COPY apps/api/package*.json /app/apps/api/
WORKDIR /app/apps/api
RUN npm ci --include=dev
COPY apps/api /app/apps/api
RUN npm run build

ENV NODE_ENV=production
ENV PYTHON_BIN=/opt/venv/bin/python

EXPOSE 4000
CMD ["npm", "run", "start"]
