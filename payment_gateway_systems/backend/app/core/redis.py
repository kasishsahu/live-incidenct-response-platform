import json
import logging
from typing import Any

import redis
from redis.exceptions import RedisError

from app.core.config import settings

logger = logging.getLogger(__name__)
client = redis.Redis.from_url(settings.redis_url, decode_responses=True, socket_connect_timeout=0.25)


def rate_limit(key: str, limit: int = 120, window_seconds: int = 60) -> bool:
    try:
        count = client.incr(key)
        if count == 1:
            client.expire(key, window_seconds)
        return count <= limit
    except RedisError:
        logger.warning("Redis rate limiter unavailable; allowing request")
        return True


def get_cached(key: str) -> dict[str, Any] | None:
    try:
        value = client.get(key)
        return json.loads(value) if value else None
    except (RedisError, json.JSONDecodeError):
        logger.warning("Redis cache unavailable; using PostgreSQL")
        return None


def set_cached(key: str, value: dict[str, Any], ttl_seconds: int = 30) -> None:
    try:
        client.setex(key, ttl_seconds, json.dumps(value, default=str))
    except RedisError:
        logger.warning("Redis cache unavailable; skipping cache write")


def delete_cached(key: str) -> None:
    try:
        client.delete(key)
    except RedisError:
        logger.warning("Redis cache unavailable; skipping cache invalidation")
