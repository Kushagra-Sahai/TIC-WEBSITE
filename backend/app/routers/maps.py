from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from route_service import RouteProviderError, geocode, optimize, reverse_geocode, route

router = APIRouter(prefix="/api/v1/maps", tags=["maps and routing"])


class Coordinate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class RouteRequest(BaseModel):
    locations: list[Coordinate] = Field(min_length=2, max_length=25)
    alternatives: bool = False
    include_instructions: bool = True


class OptimizeRequest(BaseModel):
    locations: list[Coordinate] = Field(min_length=2, max_length=12)
    preserve_order: bool = False


class RoutePreviewText(BaseModel):
    pickup: str = Field(min_length=2, max_length=200)
    destination: str = Field(min_length=2, max_length=200)
    stops: list[str] = Field(default_factory=list, max_length=10)


def provider_call(call):
    try:
        return call()
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except RouteProviderError as exc:
        raise HTTPException(503, str(exc)) from exc


@router.get("/search")
@router.get("/geocode")
def search(query: str = Query(min_length=2, max_length=200), limit: int = Query(5, ge=1, le=5), latitude: float | None = None, longitude: float | None = None):
    near = (latitude, longitude) if latitude is not None and longitude is not None else None
    if (latitude is None) != (longitude is None) or near and not (-90 <= near[0] <= 90 and -180 <= near[1] <= 180):
        raise HTTPException(422, "Provide both valid latitude and longitude, or neither.")
    return {"items": provider_call(lambda: geocode(query, limit=limit, near=near)), "provider": "openstreetmap-nominatim"}


@router.get("/reverse-geocode")
def reverse(latitude: float = Query(ge=-90, le=90), longitude: float = Query(ge=-180, le=180)):
    return provider_call(lambda: reverse_geocode(latitude, longitude))


@router.post("/route")
def get_route(body: RouteRequest):
    points = [(point.longitude, point.latitude) for point in body.locations]
    return provider_call(lambda: route(points, alternatives=body.alternatives, steps=body.include_instructions))


@router.post("/route/alternatives")
def route_alternatives(body: RouteRequest):
    points = [(point.longitude, point.latitude) for point in body.locations]
    result = provider_call(lambda: route(points, alternatives=True, steps=body.include_instructions))
    return result


@router.post("/routes/preview")
def preview_text_route(body: RoutePreviewText):
    labels = [body.pickup, *body.stops, body.destination]
    points: list[tuple[float, float]] = []
    for label in labels:
        found = provider_call(lambda value=label: geocode(value, limit=1, near=(25.3176, 83.0060)))
        if not found:
            raise HTTPException(422, f"Could not find a road location for: {label}")
        points.append((found[0]["longitude"], found[0]["latitude"]))
    result = provider_call(lambda: route(points, alternatives=True, steps=True))
    primary = result["routes"][0]
    return {**primary, "alternatives": result["routes"][1:], "provider": result["provider"]}


@router.post("/optimize")
def optimize_stops(body: OptimizeRequest):
    points = [(point.longitude, point.latitude) for point in body.locations]
    return provider_call(lambda: optimize(points, preserve_order=body.preserve_order))
