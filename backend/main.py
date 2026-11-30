import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import MetaData, Table, create_engine, insert, select
from sqlalchemy.exc import SQLAlchemyError


# ============================================================
# 1. ENVIRONMENT CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

NBMC_COMPANY_SLUG = os.getenv("NBMC_COMPANY_SLUG", "nbmc")
RESUME_BUCKET = os.getenv("RESUME_BUCKET", "talentdesk-resumes")

FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGIN",
        "http://localhost:5500"
    ).split(",")
    if origin.strip()
]

MAX_RESUME_SIZE = 5 * 1024 * 1024  # 5 MB

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing from backend/.env")


# ============================================================
# 2. DATABASE CONNECTION AND TABLE REFLECTION
# ============================================================

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=300,
    pool_size=5,
    max_overflow=10,
)

metadata = MetaData()

try:
    companies_table = Table(
        "companies",
        metadata,
        autoload_with=engine
    )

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

except SQLAlchemyError as error:
    raise RuntimeError(
        f"Unable to reflect required database tables: {error}"
    ) from error


# ============================================================
# 3. FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="NBMC Careers API",
    description=(
        "Public NBMC vacancy retrieval and job application submission API. "
        "Applicant records are never exposed through public GET endpoints."
    ),
    version="3.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)


# ============================================================
# 4. CORS CONFIGURATION
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


# ============================================================
# 5. HELPER FUNCTIONS
# ============================================================

def get_nbmc_company_id() -> int:
    """Resolve the NBMC company ID from the companies table."""

    if not NBMC_COMPANY_SLUG:
        raise HTTPException(
            status_code=503,
            detail="NBMC_COMPANY_SLUG is not configured"
        )

    try:
        with engine.connect() as connection:
            company_id = connection.execute(
                select(companies_table.c.id).where(
                    companies_table.c.slug == NBMC_COMPANY_SLUG
                )
            ).scalar_one_or_none()

        if company_id is None:
            raise HTTPException(
                status_code=404,
                detail="NBMC company was not found"
            )

        return company_id

    except HTTPException:
        raise
    except SQLAlchemyError as error:
        print("COMPANY LOOKUP ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Unable to verify NBMC company"
        )


def validate_email(email: str) -> None:
    """Basic server-side email format validation."""

    pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

    if not re.fullmatch(pattern, email):
        raise HTTPException(
            status_code=422,
            detail="Invalid email address"
        )


def validate_phone(phone: str) -> None:
    """Allow digits, spaces, plus, brackets and hyphens."""

    if not 7 <= len(phone) <= 20:
        raise HTTPException(
            status_code=422,
            detail="Please provide a valid phone number"
        )

    if not re.fullmatch(r"[0-9+\-()\s]+", phone):
        raise HTTPException(
            status_code=422,
            detail="Invalid phone number format"
        )


async def upload_resume_to_supabase(
    resume_path: str,
    file_content: bytes
) -> None:
    """Upload a validated PDF to the private Supabase Storage bucket."""

    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=503,
            detail="Supabase Storage is not configured"
        )

    encoded_path = quote(resume_path, safe="/")
    storage_url = (
        f"{SUPABASE_URL.rstrip('/')}"
        f"/storage/v1/object/"
        f"{RESUME_BUCKET}/{encoded_path}"
    )

    headers = {
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/pdf",
        "x-upsert": "false",
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            storage_url,
            content=file_content,
            headers=headers
        )
        response.raise_for_status()


async def delete_resume_from_supabase(resume_path: str) -> None:
    """Best-effort cleanup if the applicant database insert fails."""

    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        return

    encoded_path = quote(resume_path, safe="/")
    storage_url = (
        f"{SUPABASE_URL.rstrip('/')}"
        f"/storage/v1/object/"
        f"{RESUME_BUCKET}/{encoded_path}"
    )

    headers = {
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            await client.delete(storage_url, headers=headers)
    except httpx.HTTPError as error:
        print("RESUME CLEANUP ERROR:", repr(error))


def get_public_job_query(company_id: int):
    """Select only fields intended to be public on the careers website."""

    return select(
        jobs_table.c.id,
        jobs_table.c.title,
        jobs_table.c.department,
        jobs_table.c.employment_type,
        jobs_table.c.location,
        jobs_table.c.work_mode,
        jobs_table.c.description,
        jobs_table.c.requirements,
    ).where(
        jobs_table.c.company_id == company_id,
        jobs_table.c.status == "published"
    )


# ============================================================
# 6. HEALTH CHECK
# ============================================================

@app.get("/", tags=["Health"])
def home():
    return {
        "success": True,
        "message": "NBMC Careers API is running",
        "version": "3.0.0"
    }


# ============================================================
# 7. GET ALL PUBLISHED NBMC JOBS
# ============================================================

@app.get("/jobs", tags=["Public Jobs"])
def get_published_jobs():
    """
    Return published NBMC vacancies only.
    Applicant data and private resume paths are never selected.
    """

    try:
        company_id = get_nbmc_company_id()
        query = get_public_job_query(company_id).order_by(
            jobs_table.c.created_at.desc()
        )

        with engine.connect() as connection:
            rows = connection.execute(query).mappings().all()

        return {
            "success": True,
            "total": len(rows),
            "jobs": [dict(row) for row in rows]
        }

    except HTTPException:
        raise
    except SQLAlchemyError as error:
        print("PUBLIC JOB LIST ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve current job openings"
        )


# ============================================================
# 8. GET ONE PUBLISHED NBMC JOB
# ============================================================

@app.get("/jobs/{job_id}", tags=["Public Jobs"])
def get_published_job(job_id: int):
    """Return one published NBMC vacancy by its database ID."""

    try:
        company_id = get_nbmc_company_id()

        query = get_public_job_query(company_id).where(
            jobs_table.c.id == job_id
        )

        with engine.connect() as connection:
            job = connection.execute(
                query
            ).mappings().first()

        if job is None:
            raise HTTPException(
                status_code=404,
                detail="Job vacancy not found or no longer available"
            )

        return {
            "success": True,
            "job": dict(job)
        }

    except HTTPException:
        raise
    except SQLAlchemyError as error:
        print("JOB DETAIL ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve job details"
        )


# ============================================================
# 9. POST JOB APPLICATION
# ============================================================

@app.post("/jobs/{job_id}/apply", tags=["Applications"])
async def apply_for_job(
    job_id: int,
    full_name: str = Form(..., min_length=2, max_length=150),
    email: str = Form(..., max_length=254),
    phone: str = Form(..., min_length=7, max_length=20),
    portfolio_url: str | None = Form(None, max_length=500),
    introduction: str | None = Form(None, max_length=5000),
    resume: UploadFile = File(...)
):
    """
    Submit an application for a currently published NBMC vacancy.
    The resume is uploaded to private Supabase Storage.
    Applicant details are inserted into the existing applicants table.
    """

    full_name = full_name.strip()
    email = email.strip().lower()
    phone = phone.strip()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Please provide a valid full name"
        )

    validate_email(email)
    validate_phone(phone)

    if portfolio_url:
        portfolio_url = portfolio_url.strip() or None
        if portfolio_url and not re.match(
            r"^https?://",
            portfolio_url,
            flags=re.IGNORECASE
        ):
            raise HTTPException(
                status_code=422,
                detail="Portfolio URL must begin with http:// or https://"
            )

    if introduction:
        introduction = introduction.strip() or None

    if not resume.filename or not resume.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF resumes are accepted"
        )

    # Read at most 5 MB + 1 byte to enforce the upload limit.
    resume_content = await resume.read(MAX_RESUME_SIZE + 1)

    if not resume_content:
        raise HTTPException(
            status_code=400,
            detail="Resume file is empty"
        )

    if len(resume_content) > MAX_RESUME_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Resume must be 5 MB or smaller"
        )

    # Validate file signature; extension alone is not sufficient.
    if not resume_content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is not a valid PDF"
        )

    resume_path = None
    resume_uploaded = False

    try:
        company_id = get_nbmc_company_id()

        # Confirm the requested job belongs to NBMC and is published.
        with engine.connect() as connection:
            job = connection.execute(
                select(
                    jobs_table.c.id,
                    jobs_table.c.title
                ).where(
                    jobs_table.c.id == job_id,
                    jobs_table.c.company_id == company_id,
                    jobs_table.c.status == "published"
                )
            ).mappings().first()

        if job is None:
            raise HTTPException(
                status_code=404,
                detail="This NBMC job vacancy is not available"
            )

        # Use a generated filename; do not trust the original filename.
        resume_filename = f"{uuid.uuid4().hex}.pdf"
        resume_path = f"{job_id}/{resume_filename}"

        await upload_resume_to_supabase(
            resume_path,
            resume_content
        )
        resume_uploaded = True

        applicant_data = {
            "job_id": job_id,
            "full_name": full_name,
            "email": email,
            "phone": phone,
            "portfolio_url": portfolio_url,
            "introduction": introduction,
            "resume_path": resume_path,
            "status": "applied",
            "applied_at": datetime.now(timezone.utc),
        }

        try:
            with engine.begin() as connection:
                result = connection.execute(
                    insert(applicants_table)
                    .values(**applicant_data)
                    .returning(
                        applicants_table.c.id,
                        applicants_table.c.applied_at
                    )
                )
                applicant = result.mappings().one()

        except SQLAlchemyError as error:
            print("APPLICANT DATABASE INSERT ERROR:", repr(error))

            if resume_uploaded and resume_path:
                await delete_resume_from_supabase(resume_path)

            raise HTTPException(
                status_code=500,
                detail="Unable to save application to the database"
            )

        return {
            "success": True,
            "message": "Application submitted successfully",
            "application": {
                "applicant_id": applicant["id"],
                "job_id": job_id,
                "job_title": job["title"],
                "status": "applied",
                "applied_at": applicant["applied_at"],
            }
        }

    except HTTPException:
        raise
    except httpx.HTTPStatusError as error:
        print(
            "SUPABASE STORAGE HTTP ERROR:",
            error.response.status_code,
            error.response.text
        )
        raise HTTPException(
            status_code=502,
            detail="Supabase Storage rejected the resume upload"
        )
    except httpx.HTTPError as error:
        print("SUPABASE STORAGE ERROR:", repr(error))
        raise HTTPException(
            status_code=502,
            detail="Unable to upload resume to Supabase Storage"
        )
    except SQLAlchemyError as error:
        print("APPLICATION DATABASE ERROR:", repr(error))

        if resume_uploaded and resume_path:
            await delete_resume_from_supabase(resume_path)

        raise HTTPException(
            status_code=500,
            detail="Database error while processing application"
        )


# ============================================================
# 10. APPLICATION STARTUP
# ============================================================

@app.on_event("startup")
def startup_event():
    print("---------------------------------------")
    print("NBMC CAREERS API STARTED")
    print("---------------------------------------")
    print("Database: Connected")
    print("Company slug:", NBMC_COMPANY_SLUG)
    print("Resume bucket:", RESUME_BUCKET)
    print("Frontend origins:", FRONTEND_ORIGINS)
    print("Public endpoints:")
    print("  GET  /jobs")
    print("  GET  /jobs/{job_id}")
    print("  POST /jobs/{job_id}/apply")
    print("Swagger UI: /docs")
    print("ReDoc: /redoc")
    print("---------------------------------------")


# ============================================================
# 11. RUN DIRECTLY (OPTIONAL)
# ============================================================

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )
