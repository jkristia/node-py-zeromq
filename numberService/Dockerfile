# syntax=docker/dockerfile:1
FROM python:3.12-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

COPY numberService/src ./numberService/src

EXPOSE 5555
CMD ["python", "numberService/src/main.py"]
