"""Free OpenStreetMap based geocoding and road routing.

The default OSRM/Nominatim hosts are community services with fair-use limits.
Set OSRM_BASE_URL and NOMINATIM_BASE_URL to self-hosted instances for production
traffic; no API key or billing account is required by this implementation.
"""
from __future__ import annotations

import json
import os
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

OSRM_BASE_URL = os.getenv("OSRM_BASE_URL", "https://router.project-osrm.org").rstrip("/")
NOMINATIM_BASE_URL = os.getenv("NOMINATIM_BASE_URL", "https://nominatim.openstreetmap.org").rstrip("/")
USER_AGENT = os.getenv("MAPS_USER_AGENT", "TIC-TravelInfoCentre/1.0 (route planning)")
_geocode_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_route_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_nominatim_last_request = 0.0


def _get_json(url: str, *, timeout: float = 12.0) -> Any:
    request = Request(url, headers={"Accept": "application/json", "User-Agent": USER_AGENT})
    try:
        with urlopen(request, timeout=timeout) as response:
            return json.loads(response.read(4_000_000))
    except (HTTPError, URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
        raise RouteProviderError("The free map service is temporarily unavailable.") from exc


class RouteProviderError(Exception):
    pass


def _cached(cache: dict[str, tuple[float, dict[str, Any]]], key: str) -> dict[str, Any] | None:
    row = cache.get(key)
    if not row:
        return None
    expires, value = row
    if expires <= time.monotonic():
        cache.pop(key, None)
        return None
    return value


def _put(cache: dict[str, tuple[float, dict[str, Any]]], key: str, value: dict[str, Any], ttl: int = 900) -> None:
    if len(cache) > 5000:
        now = time.monotonic()
        for stale in [k for k, (expiry, _) in cache.items() if expiry <= now][:1000]:
            cache.pop(stale, None)
    cache[key] = (time.monotonic() + ttl, value)


def geocode(query: str, *, limit: int = 1, near: tuple[float, float] | None = None) -> list[dict[str, Any]]:
    global _nominatim_last_request
    clean = " ".join(query.split())[:200]
    key = f"{clean.casefold()}|{limit}|{near}"
    cached = _cached(_geocode_cache, key)
    if cached:
        return cached["items"]
    # Nominatim policy asks clients to stay at or below one request per second.
    delay = 1.0 - (time.monotonic() - _nominatim_last_request)
    if delay > 0:
        time.sleep(delay)
    params: dict[str, str | int] = {"q": clean, "format": "jsonv2", "limit": max(1, min(limit, 5)), "addressdetails": 1, "countrycodes": "in"}
    if near:
        lat, lon = near
        params["viewbox"] = f"{lon - 2},{lat + 2},{lon + 2},{lat - 2}"
        params["bounded"] = 0
    _nominatim_last_request = time.monotonic()
    raw = _get_json(f"{NOMINATIM_BASE_URL}/search?{urlencode(params)}")
    items = []
    if isinstance(raw, list):
        for item in raw:
            try:
                items.append({"latitude": float(item["lat"]), "longitude": float(item["lon"]),
                              "address": str(item.get("display_name", "")), "place_id": str(item.get("place_id", ""))})
            except (KeyError, TypeError, ValueError):
                continue
    _put(_geocode_cache, key, {"items": items}, ttl=86400)
    return items


def reverse_geocode(latitude: float, longitude: float) -> dict[str, Any]:
    key = f"reverse:{latitude:.5f},{longitude:.5f}"
    cached = _cached(_geocode_cache, key)
    if cached:
        return cached
    raw = _get_json(f"{NOMINATIM_BASE_URL}/reverse?{urlencode({'format': 'jsonv2', 'lat': latitude, 'lon': longitude, 'zoom': 18})}")
    if not isinstance(raw, dict) or not raw.get("display_name"):
        raise ValueError("No address was found for these coordinates.")
    result = {"latitude": latitude, "longitude": longitude, "address": str(raw["display_name"]), "address_details": raw.get("address", {})}
    _put(_geocode_cache, key, result, ttl=86400)
    return result


def route(points: list[tuple[float, float]], *, alternatives: bool = False, steps: bool = True, overview: str = "full") -> dict[str, Any]:
    if len(points) < 2 or len(points) > 25:
        raise ValueError("A route requires 2 to 25 locations.")
    if any(not (-180 <= lon <= 180 and -90 <= lat <= 90) for lon, lat in points):
        raise ValueError("One or more coordinates are outside valid bounds.")
    coords = ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in points)
    params = {"overview": overview, "geometries": "geojson", "steps": "true" if steps else "false", "alternatives": "true" if alternatives else "false", "annotations": "false"}
    key = f"route:{coords}:{urlencode(params)}"
    cached = _cached(_route_cache, key)
    if cached:
        return cached
    ors_key = os.getenv("ORS_API_KEY", "").strip()
    if ors_key:
        try:
            result = _ors_route(points, ors_key, alternatives=alternatives, steps=steps)
            _put(_route_cache, key, result, ttl=600)
            return result
        except RouteProviderError:
            # ORS is the preferred provider; OSRM is a free keyless fallback.
            # Its returned geometry is still a road route, never a straight line.
            pass
    raw = _get_json(f"{OSRM_BASE_URL}/route/v1/driving/{coords}?{urlencode(params)}")
    if not isinstance(raw, dict) or raw.get("code") != "Ok" or not raw.get("routes"):
        raise ValueError("No driving road route was found for those locations.")
    results = []
    for item in raw["routes"][:3]:
        geometry = item.get("geometry", {}).get("coordinates")
        if not isinstance(geometry, list) or len(geometry) < 2:
            continue
        legs = item.get("legs", [])
        instructions = []
        for leg_index, leg in enumerate(legs):
            for step in leg.get("steps", []):
                maneuver = step.get("maneuver", {})
                instructions.append({"text": " ".join(x for x in (maneuver.get("type", "continue").replace("_", " "), maneuver.get("modifier", "").replace("_", " "), step.get("name", "")) if x),
                                     "distance_m": round(float(step.get("distance", 0))), "duration_s": round(float(step.get("duration", 0))),
                                     "location": maneuver.get("location"), "leg_index": leg_index})
        results.append({"distance_km": round(float(item["distance"]) / 1000, 2), "duration_minutes": max(1, round(float(item["duration"]) / 60)),
                        "distance_m": round(float(item["distance"])), "duration_s": round(float(item["duration"])),
                        "route_coordinates": geometry, "instructions": instructions, "legs": [{"distance_m": round(float(leg.get("distance", 0))), "duration_s": round(float(leg.get("duration", 0)))} for leg in legs]})
    if not results:
        raise ValueError("The road router returned no usable road geometry.")
    result = {"routes": results, "provider": "openstreetmap-osrm"}
    _put(_route_cache, key, result, ttl=600)
    return result


def _ors_route(points: list[tuple[float, float]], api_key: str, *, alternatives: bool, steps: bool) -> dict[str, Any]:
    body: dict[str, Any] = {"coordinates": [[lon, lat] for lon, lat in points], "preference": "shortest", "instructions": steps, "geometry": True, "geometry_simplify": False}
    if alternatives and len(points) == 2:
        body["alternative_routes"] = {"target_count": 3, "share_factor": 0.6, "weight_factor": 1.4}
    request = Request(f"https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson", data=json.dumps(body).encode(),
                      headers={"Accept": "application/geo+json, application/json", "Content-Type": "application/json", "Authorization": api_key, "User-Agent": USER_AGENT}, method="POST")
    try:
        with urlopen(request, timeout=15) as response:
            raw = json.loads(response.read(4_000_000))
    except (HTTPError, URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
        raise RouteProviderError("The ORS route request failed; trying the free OSRM road router.") from exc
    features = raw.get("features", []) if isinstance(raw, dict) else []
    results = []
    for feature in features[:3]:
        properties = feature.get("properties", {})
        summary = properties.get("summary", {})
        geometry = feature.get("geometry", {}).get("coordinates")
        if not isinstance(geometry, list) or len(geometry) < 2:
            continue
        instructions = []
        for segment in properties.get("segments", []):
            for step in segment.get("steps", []):
                instructions.append({"text": str(step.get("instruction", "Continue")), "distance_m": round(float(step.get("distance", 0))),
                                     "duration_s": round(float(step.get("duration", 0))), "location": step.get("way_points")})
        distance_m, duration_s = float(summary["distance"]), float(summary["duration"])
        results.append({"distance_km": round(distance_m / 1000, 2), "duration_minutes": max(1, round(duration_s / 60),),
                        "distance_m": round(distance_m), "duration_s": round(duration_s), "route_coordinates": geometry,
                        "instructions": instructions, "legs": []})
    if not results:
        raise RouteProviderError("ORS returned no road geometry; trying the free OSRM road router.")
    return {"routes": results, "provider": "openrouteservice"}


def optimize(points: list[tuple[float, float]], *, preserve_order: bool) -> dict[str, Any]:
    if preserve_order:
        return route(points, steps=True)
    if len(points) < 3 or len(points) > 12:
        raise ValueError("Stop optimization requires 3 to 12 locations.")
    coords = ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in points)
    params = {"roundtrip": "false", "source": "first", "destination": "last", "overview": "full", "geometries": "geojson", "steps": "true"}
    raw = _get_json(f"{OSRM_BASE_URL}/trip/v1/driving/{coords}?{urlencode(params)}")
    if not isinstance(raw, dict) or raw.get("code") != "Ok" or not raw.get("trips"):
        raise ValueError("The road router could not optimize these stops.")
    trip = raw["trips"][0]
    geometry = trip.get("geometry", {}).get("coordinates")
    if not isinstance(geometry, list) or len(geometry) < 2:
        raise ValueError("The road router returned no usable road geometry.")
    return {"routes": [{"distance_km": round(float(trip["distance"]) / 1000, 2), "duration_minutes": max(1, round(float(trip["duration"]) / 60)),
                         "distance_m": round(float(trip["distance"])), "duration_s": round(float(trip["duration"])), "route_coordinates": geometry,
                         "instructions": [], "legs": []}], "waypoint_order": [int(x["waypoint_index"]) for x in raw.get("waypoints", [])], "provider": "openstreetmap-osrm"}
