"""
Cross-service Event Bus client using Redis Streams.
Mirrors packages/core/src/service/EventBus.ts

Usage:
    from buildlish.eventbus import EventBus

    # Emit
    await EventBus.emit('sales.order.confirmed', {'orderId': '...'}, source='sales')

    # Subscribe (on startup)
    EventBus.on('sales.order.confirmed', 'inventory', handle_order)
    await EventBus.start()
"""

from __future__ import annotations
import asyncio
import json
import logging
import os
import uuid
from typing import Any, Callable, Awaitable

logger = logging.getLogger("buildlish.eventbus")

EventHandler = Callable[["BusEvent"], Awaitable[None]]

STREAM_PREFIX = "buildlish:events:"


class BusEvent:
    __slots__ = ("id", "type", "data", "source", "timestamp", "trace_id")

    def __init__(self, id: str, type: str, data: dict, source: str, timestamp: str, trace_id: str = ""):
        self.id = id
        self.type = type
        self.data = data
        self.source = source
        self.timestamp = timestamp
        self.trace_id = trace_id


class _EventBus:
    def __init__(self) -> None:
        self._handlers: dict[str, list[tuple[str, EventHandler]]] = {}
        self._running = False
        self._task: asyncio.Task | None = None
        self._redis: Any = None

    async def _get_redis(self):
        if self._redis is None:
            try:
                import redis.asyncio as aioredis
                url = os.environ.get("REDIS_URL", "redis://localhost:6379")
                self._redis = aioredis.from_url(url, decode_responses=True)
            except ImportError:
                logger.warning("redis package not installed — EventBus disabled")
                return None
        return self._redis

    async def emit(
        self,
        event_type: str,
        data: dict[str, Any],
        *,
        source: str = "",
        trace_id: str = "",
    ) -> str | None:
        r = await self._get_redis()
        if r is None:
            return None

        stream_key = STREAM_PREFIX + event_type.split(".")[0]
        from datetime import datetime, timezone

        entry_id = await r.xadd(
            stream_key,
            {
                "type": event_type,
                "data": json.dumps(data),
                "source": source,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "traceId": trace_id,
            },
            maxlen=10000,
        )
        return entry_id

    def on(self, event_type: str, group: str, handler: EventHandler) -> None:
        existing = self._handlers.get(event_type, [])
        existing.append((group, handler))
        self._handlers[event_type] = existing

    async def start(self, interval: float = 1.0) -> None:
        if self._running:
            return
        self._running = True

        # Ensure consumer groups exist
        r = await self._get_redis()
        if r is None:
            return

        for event_type, subs in self._handlers.items():
            stream_key = STREAM_PREFIX + event_type.split(".")[0]
            for group, _ in subs:
                try:
                    await r.xgroup_create(stream_key, group, "$", mkstream=True)
                except Exception as e:
                    if "BUSYGROUP" not in str(e):
                        logger.warning(f"Could not create group {group}: {e}")

        self._task = asyncio.create_task(self._poll_loop(interval))
        logger.info(f"EventBus started (polling every {interval}s)")

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
            self._task = None
        if self._redis is not None:
            try:
                await self._redis.aclose()
            except Exception:
                pass
            self._redis = None

    async def _poll_loop(self, interval: float) -> None:
        while self._running:
            try:
                await self._poll()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"EventBus poll error: {e}")
            await asyncio.sleep(interval)

    async def _poll(self) -> None:
        r = await self._get_redis()
        if r is None:
            return

        for event_type, subs in self._handlers.items():
            stream_key = STREAM_PREFIX + event_type.split(".")[0]
            for group, handler in subs:
                try:
                    results = await r.xreadgroup(
                        group, f"{group}-consumer",
                        {stream_key: ">"},
                        count=10,
                        block=0,
                    )
                    if not results:
                        continue

                    for _, entries in results:
                        for entry_id, fields in entries:
                            event = BusEvent(
                                id=entry_id,
                                type=fields.get("type", ""),
                                data=json.loads(fields.get("data", "{}")),
                                source=fields.get("source", ""),
                                timestamp=fields.get("timestamp", ""),
                                trace_id=fields.get("traceId", ""),
                            )
                            try:
                                await handler(event)
                            except Exception as e:
                                logger.error(f"EventBus handler error for {event.type}: {e}")
                            await r.xack(stream_key, group, entry_id)
                except Exception as e:
                    if "NOGROUP" not in str(e):
                        logger.error(f"EventBus read error {stream_key}/{group}: {e}")


EventBus = _EventBus()
