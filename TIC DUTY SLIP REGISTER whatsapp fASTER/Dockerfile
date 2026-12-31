FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --create-home --uid 10002 dutyapp \
    && mkdir -p /srv/tic/storage/data /srv/tic/storage/uploads \
    && chown -R dutyapp:dutyapp /app /srv/tic
COPY ["TIC DUTY SLIP REGISTER whatsapp fASTER/backend", "./backend"]
COPY ["TIC DUTY SLIP REGISTER whatsapp fASTER/frontend", "./frontend"]
USER dutyapp
EXPOSE 3000
CMD ["gunicorn", "--workers", "1", "--threads", "8", "--timeout", "60", "--bind", "0.0.0.0:3000", "backend.wsgi:application"]
