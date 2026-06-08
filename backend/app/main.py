from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging
from app.api.auth.router import router as auth_router
from app.api.admin.bots import router as bots_router

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="Alem RAG API",
    description="Multi-tenant chatbot RAG backend utilizing PostgreSQL",
    version="1.0.0",
)

# CORS middleware config
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all. Change in production.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router)
app.include_router(bots_router)

@app.get("/health", tags=["health"])
async def health_check():
    """Verify that the API is alive and reachable."""
    return {"status": "ok", "app": "Alem RAG API"}

@app.on_event("startup")
async def startup_event():
    logger.info("Starting up Alem RAG API...")

@app.on_event("shutdown")
async def shutdown_event():
    logger.info("Shutting down Alem RAG API...")
