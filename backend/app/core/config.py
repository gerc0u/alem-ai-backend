from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import EmailStr, AnyHttpUrl
from typing import Optional

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    LLM_BASE_URL: str = "https://llm.nitec.kz"
    LLM_API_KEY: str
    LLM_CHAT_MODEL: str = "alemgpt-intent"
    LLM_EMBEDDING_MODEL: str = "BAAI/bge-m3"

settings = Settings()
