FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir fastapi uvicorn
# build context = hw/app · server.py reads Path(__file__).parent.parent/shared = /shared
COPY mock-ai/server.py /app/server.py
COPY shared /shared
EXPOSE 8000
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
