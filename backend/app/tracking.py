"""In-process WebSocket fan-out. Run one API worker or add a shared broker for scale-out."""
from collections import defaultdict
from fastapi import WebSocket


class TripConnections:
    def __init__(self) -> None:
        self._by_trip: dict[str, set[WebSocket]] = defaultdict(set)

    async def add(self, trip_id: str, socket: WebSocket) -> None:
        await socket.accept()
        self._by_trip[trip_id].add(socket)

    def remove(self, trip_id: str, socket: WebSocket) -> None:
        self._by_trip[trip_id].discard(socket)
        if not self._by_trip[trip_id]:
            self._by_trip.pop(trip_id, None)

    async def publish(self, trip_id: str, event: dict) -> None:
        stale = []
        for socket in tuple(self._by_trip.get(trip_id, ())):
            try:
                await socket.send_json(event)
            except Exception:
                stale.append(socket)
        for socket in stale:
            self.remove(trip_id, socket)


trip_connections = TripConnections()
