
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from sqlalchemy import create_engine, text, MetaData, Table, select
from sqlalchemy.exc import SQLAlchemyError
# Load environment variables from backend/.env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# Environment variables
DATABASE_URL = os.getenv("DATABASE_URL")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

FRONTEND_ORIGIN = os.getenv(
    "FRONTEND_ORIGIN",
    "http://localhost:5500"
)

# Database connection
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing from .env")

# SQLAlchemy engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=300,
)

# Reflect existing HR database tables
metadata = MetaData()

jobs_table = Table(
    "jobs",
    metadata,
    autoload_with=engine
)

applicants_table = Table(
    "applicants",
    metadata,
    autoload_with=engine
)

# FastAPI application
app = FastAPI(
    title="NBMC Careers API",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=False,
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/")
def home():
    return {
        "message": "NBMC Careers API is running"
    }


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected"
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )


@app.get("/api/v1/jobs")
def get_jobs():
    try:
        query = (
            select(
                jobs_table.c.id,
                jobs_table.c.title,
                jobs_table.c.department,
                jobs_table.c.employment_type,
                jobs_table.c.location,
                jobs_table.c.work_mode,
                jobs_table.c.description,
                jobs_table.c.requirements,
                jobs_table.c.status,
            )
            .where(jobs_table.c.status != "draft")
            .order_by(jobs_table.c.id.desc())
        )

        with engine.connect() as connection:
            results = connection.execute(query).mappings().all()

        return {
            "success": True,
            "total": len(results),
            "jobs": [dict(row) for row in results]
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve job openings"
        )

