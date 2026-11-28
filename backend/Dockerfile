# ShopWello Python API — FastAPI + uvicorn
# Build from repo root: docker build -f backend/Dockerfile backend
# Or from backend/: docker build .

FROM python:3.12-slim-bookworm AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app

WORKDIR /app

RUN useradd --create-home --uid 1001 appuser

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY shopwello/ ./shopwello/

USER appuser
EXPOSE 8000

# Railway (and other PaaS) inject $PORT at runtime. Default to 8000 for
# local Docker Compose which doesn't set it.
ENV PORT=8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request, os; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",8000)}/health')"

CMD ["sh", "-c", "uvicorn shopwello.main:app --host 0.0.0.0 --port ${PORT}"]
