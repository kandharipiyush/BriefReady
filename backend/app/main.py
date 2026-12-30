import logging
import threading
import time
from collections import defaultdict
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import analytics, auth, briefs, clarifications, projects, requirements, scope_changes
from app.services.demo_seed import seed_demo_data

settings = get_settings()
logger = logging.getLogger(__name__)

# Lightweight in-memory rate limiter (Redis optional for multi-worker deployments)
_rate_buckets: dict[str, list[float]] = defaultdict(list)
_db_ready = False
_db_init_error: str = ""


def _init_db_and_seed() -> None:
    global _db_ready, _db_init_error
    for attempt in range(1, 6):
        try:
            logger.info("Initializing database schema (attempt %d/5)...", attempt)
            Base.metadata.create_all(bind=engine)
            db = SessionLocal()
            try:
                seed_demo_data(db)
            finally:
                db.close()
            _db_ready = True
            _db_init_error = ""
            logger.info("Database schema and demo seed ready.")
            return
        except Exception as exc:
            _db_init_error = type(exc).__name__
            logger.warning("Database init attempt %d failed (%s): %s", attempt, type(exc).__name__, str(exc)[:240])
            time.sleep(min(attempt * 2, 10))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.ENVIRONMENT.lower() == "production" and "change-in-production" in settings.SECRET_KEY:
        logger.warning("SECURITY WARNING: Default SECRET_KEY detected in production! Set SECRET_KEY in environment.")
    # Run DB creation/seed off the startup blocking path so Uvicorn binds $PORT immediately on Render
    t = threading.Thread(target=_init_db_and_seed, daemon=True)
    t.start()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="BriefReady — Evidence-Driven Project Intelligence & Scope Assurance API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    # Skip health check and CORS preflight
    if request.method == "OPTIONS" or request.url.path in ("/", "/api/health"):
        return await call_next(request)
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    window_start = now - 60.0
    bucket = [t for t in _rate_buckets[client_ip] if t > window_start]
    if len(bucket) >= settings.RATE_LIMIT_PER_MINUTE * 4:  # generous for SPA burst calls
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Please retry shortly."})
    bucket.append(now)
    _rate_buckets[client_ip] = bucket
    if len(_rate_buckets) > 512:
        stale_ips = [ip for ip, ts in _rate_buckets.items() if not ts or ts[-1] <= window_start]
        for ip in stale_ips:
            _rate_buckets.pop(ip, None)
    return await call_next(request)


app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(requirements.router)
app.include_router(clarifications.router)
app.include_router(scope_changes.router)
app.include_router(briefs.router)
app.include_router(analytics.router)


@app.get("/")
def root():
    return {
        "name": "BriefReady API",
        "tagline": "From Vague Requests to Verified Project Scope.",
        "version": settings.APP_VERSION,
        "ai_configured": settings.ai_enabled,
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "ai_configured": settings.ai_enabled, "db_ready": _db_ready}
