FROM node:22-alpine AS staff-portal-build
WORKDIR /workspace/frontend/tic-staff-portal
COPY frontend/tic-staff-portal/package*.json ./
RUN npm install
COPY frontend/tic-staff-portal/ ./
COPY frontend/src/ /workspace/frontend/src/
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY backend/route_service.py ./route_service.py
COPY ["TIC DUTY SLIP REGISTER whatsapp fASTER/backend", "/app/repo/TIC DUTY SLIP REGISTER whatsapp fASTER/backend"]
COPY ["TIC DUTY SLIP REGISTER whatsapp fASTER/public", "/app/repo/TIC DUTY SLIP REGISTER whatsapp fASTER/public"]
COPY --from=staff-portal-build /workspace/frontend/tic-staff-portal/dist /app/repo/frontend/tic-staff-portal/dist
ENV TIC_APP_REPO_ROOT=/app/repo
RUN useradd --create-home --uid 10001 appuser && mkdir -p /srv/tic/storage && chown -R appuser:appuser /app /srv/tic
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
