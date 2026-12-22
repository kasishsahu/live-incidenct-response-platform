import hashlib
import hmac
import time
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from sqlalchemy import select

from app.core.config import settings
from app.core.redis import rate_limit
from app.db.session import get_db
from app.models.entities import User
from app.models.enums import UserRole
from app.services.common import canonical_hash


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_registration_login_and_protected_access(client, user_token):
    assert client.get("/api/v1/auth/me", headers=auth(user_token)).status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401
    duplicate = client.post(
        "/api/v1/auth/register",
        json={"email": "merchant@example.com", "password": "secure-password-123"},
    )
    assert duplicate.status_code == 409
    forbidden = client.get("/api/v1/admin/analytics", headers=auth(user_token))
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["message"] == "Administrator access required"


def test_payment_validation_and_error_shape(client, user_token):
    response = client.post(
        "/api/v1/payments",
        headers={**auth(user_token), "Idempotency-Key": "payment-validation"},
        json={"amount": "0", "currency": "USD"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["message"] == "Validation failed"
    unsupported = client.post(
        "/api/v1/payments",
        headers={**auth(user_token), "Idempotency-Key": "payment-currency"},
        json={"amount": "1.00", "currency": "XYZ"},
    )
    assert unsupported.status_code == 422


def test_admin_analytics_is_role_protected_and_functional(client):
    registration = client.post(
        "/api/v1/auth/register",
        json={"email": "operator@example.com", "password": "secure-password-123"},
    )
    assert registration.status_code == 201
    session_generator = client.app.dependency_overrides[get_db]()
    db = next(session_generator)
    user = db.scalar(select(User).where(User.email == "operator@example.com"))
    user.role = UserRole.ADMIN
    db.commit()
    db.close()
    session_generator.close()
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "operator@example.com", "password": "secure-password-123"},
    ).json()["access_token"]
    response = client.get("/api/v1/admin/analytics", headers=auth(token))
    assert response.status_code == 200
    assert response.json()["total_transactions"] == 0
    assert response.json()["transaction_volume_by_currency"] == {}


def test_payment_idempotency_and_payload_conflict(client, user_token):
    headers = {**auth(user_token), "Idempotency-Key": "payment-key-0001"}
    body = {"amount": "24.50", "currency": "USD", "description": "Order 42"}
    first = client.post("/api/v1/payments", headers=headers, json=body)
    replay = client.post("/api/v1/payments", headers=headers, json=body)
    changed = client.post(
        "/api/v1/payments",
        headers=headers,
        json={"amount": "25.00", "currency": "USD", "description": "Order 42"},
    )
    assert first.status_code == 201
    assert first.json()["status"] == "SUCCESS"
    assert replay.status_code == 200
    assert replay.json()["id"] == first.json()["id"]
    assert changed.status_code == 409
    assert client.get("/api/v1/payments", headers=auth(user_token)).json()[0]["id"] == first.json()["id"]
    detail = client.get(f"/api/v1/payments/{first.json()['id']}", headers=auth(user_token))
    audit = client.get(f"/api/v1/payments/{first.json()['id']}/audit", headers=auth(user_token))
    assert detail.status_code == 200
    assert detail.json()["user_id"]
    assert audit.status_code == 200
    assert [entry["new_status"] for entry in audit.json()] == ["PROCESSING", "SUCCESS"]


def test_failed_payment_retry_and_invalid_transition(client, user_token):
    failed = client.post(
        "/api/v1/payments",
        headers={**auth(user_token), "Idempotency-Key": "payment-key-fail"},
        json={"amount": "10", "currency": "USD", "simulation_outcome": "failure"},
    )
    assert failed.status_code == 201
    assert failed.json()["status"] == "FAILED"
    retry = client.post(
        f"/api/v1/payments/{failed.json()['id']}/retry",
        headers={**auth(user_token), "Idempotency-Key": "payment-retry-001"},
    )
    assert retry.status_code == 201
    assert retry.json()["status"] == "SUCCESS"
    assert retry.json()["attempt_number"] == 2
    invalid_retry = client.post(
        f"/api/v1/payments/{retry.json()['id']}/retry",
        headers={**auth(user_token), "Idempotency-Key": "payment-retry-002"},
    )
    assert invalid_retry.status_code == 409


def test_partial_and_full_refunds_are_bounded(client, user_token):
    payment = client.post(
        "/api/v1/payments",
        headers={**auth(user_token), "Idempotency-Key": "payment-refund-001"},
        json={"amount": "15.00", "currency": "USD"},
    ).json()
    first = client.post(
        f"/api/v1/payments/{payment['id']}/refund",
        headers={**auth(user_token), "Idempotency-Key": "refund-key-0001"},
        json={"amount": "5.00"},
    )
    second = client.post(
        f"/api/v1/payments/{payment['id']}/refund",
        headers={**auth(user_token), "Idempotency-Key": "refund-key-0002"},
        json={"amount": "10.00"},
    )
    excess = client.post(
        f"/api/v1/payments/{payment['id']}/refund",
        headers={**auth(user_token), "Idempotency-Key": "refund-key-0003"},
        json={"amount": "0.01"},
    )
    assert first.status_code == second.status_code == 201
    assert excess.status_code == 422
    assert len(client.get("/api/v1/refunds", headers=auth(user_token)).json()) == 2


def test_webhook_signature_and_replay_protection(client, user_token):
    timestamp = int(time.time())
    event_id = "provider-event-0001"
    payload = {"event_type": "test.paid", "data": {"order": 12}}
    message = f"{timestamp}.{event_id}.{canonical_hash(payload)}".encode()
    signature = hmac.new(settings.webhook_secret.encode(), message, hashlib.sha256).hexdigest()
    body = {"event_id": event_id, "timestamp": timestamp, "payload": payload, "signature": signature}
    headers = auth(user_token)
    accepted = client.post("/api/v1/webhooks/test", headers=headers, json=body)
    replay = client.post("/api/v1/webhooks/test", headers=headers, json=body)
    invalid = client.post(
        "/api/v1/webhooks/test",
        headers=headers,
        json={**body, "event_id": "provider-event-0002", "signature": "bad"},
    )
    assert accepted.status_code == 201
    assert replay.status_code == 409
    assert invalid.status_code == 401
    stale = client.post(
        "/api/v1/webhooks/test",
        headers=headers,
        json={**body, "event_id": "provider-event-stale", "timestamp": timestamp - 600},
    )
    assert stale.status_code == 401


def test_webhook_delivery_retry_backoff(client, user_token):
    client.post(
        "/api/v1/payments",
        headers={**auth(user_token), "Idempotency-Key": "payment-for-webhook"},
        json={"amount": "4.00", "currency": "USD"},
    )
    delivery = client.get("/api/v1/webhooks/deliveries", headers=auth(user_token)).json()[0]
    first = client.post(
        f"/api/v1/webhooks/deliveries/{delivery['id']}/retry",
        headers=auth(user_token),
        params={"simulate_failure": True},
    )
    too_soon = client.post(
        f"/api/v1/webhooks/deliveries/{delivery['id']}/retry",
        headers=auth(user_token),
    )
    assert first.status_code == 200
    assert first.json()["status"] == "FAILED"
    assert first.json()["attempts"] == 1
    assert too_soon.status_code == 429


def test_redis_rate_limit_fails_open(monkeypatch):
    from redis.exceptions import RedisError
    import app.core.redis as redis_module

    class BrokenRedis:
        def incr(self, _key):
            raise RedisError("offline")

    monkeypatch.setattr(redis_module, "client", BrokenRedis())
    assert rate_limit("test-offline-key") is True


def test_parallel_identical_payment_requests_are_idempotent(client, user_token):
    barrier = Barrier(2)
    headers = {**auth(user_token), "Idempotency-Key": "payment-parallel-001"}
    body = {"amount": "7.00", "currency": "USD"}

    def create():
        barrier.wait()
        return client.post("/api/v1/payments", headers=headers, json=body)

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: create(), range(2)))
    assert {response.status_code for response in responses} <= {200, 201}
    assert responses[0].json()["id"] == responses[1].json()["id"]
