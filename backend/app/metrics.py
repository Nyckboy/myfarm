"""Numbers that Prometheus reads on /metrics. nginx doesn't forward that path, so it isn't public."""

import time

from fastapi import FastAPI, Request, Response
from prometheus_client import CONTENT_TYPE_LATEST, Histogram, generate_latest

# 0.3 s is the target response time, so it needs its own bucket.
REQUESTS = Histogram(
    "myfarm_http_request_duration_seconds",
    "Time taken to answer a request",
    ["method", "route", "status"],
    buckets=(0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2.5, 5, 10),
)


def setup_metrics(app: FastAPI) -> None:
    @app.middleware("http")
    async def measure(request: Request, call_next):
        start = time.perf_counter()
        status = 500  # What the visitor gets if the code below fails.
        try:
            response = await call_next(request)
            status = response.status_code
            return response
        finally:
            # "/api/animals/{animal_id}", not "/api/animals/42": one series per route, not per animal.
            route = getattr(request.scope.get("route"), "path", "unknown")
            REQUESTS.labels(request.method, route, status).observe(time.perf_counter() - start)

    @app.get("/metrics", include_in_schema=False)
    def metrics() -> Response:
        return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
