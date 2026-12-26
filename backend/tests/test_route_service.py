import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import route_service


def test_osrm_route_returns_road_geometry_and_instructions(monkeypatch):
    monkeypatch.delenv("ORS_API_KEY", raising=False)
    monkeypatch.setattr(route_service, "_get_json", lambda _url: {
        "code": "Ok",
        "routes": [{"distance": 12345, "duration": 1800,
                    "geometry": {"coordinates": [[82.9, 25.3], [82.91, 25.31], [82.92, 25.32]]},
                    "legs": [{"distance": 12345, "duration": 1800,
                              "steps": [{"distance": 200, "duration": 30, "name": "GT Road",
                                         "maneuver": {"type": "turn", "modifier": "left", "location": [82.9, 25.3]}}]}]}],
    })
    result = route_service.route([(82.9, 25.3), (82.92, 25.32)])
    selected = result["routes"][0]
    assert result["provider"] == "openstreetmap-osrm"
    assert selected["distance_km"] == 12.35
    assert selected["route_coordinates"] == [[82.9, 25.3], [82.91, 25.31], [82.92, 25.32]]
    assert selected["instructions"][0]["text"] == "turn left GT Road"


def test_ors_is_preferred_when_configured(monkeypatch):
    monkeypatch.setenv("ORS_API_KEY", "test-key")
    expected = {"routes": [{"distance_km": 2.0, "route_coordinates": [[1, 2], [2, 3]]}], "provider": "openrouteservice"}
    monkeypatch.setattr(route_service, "_ors_route", lambda *_args, **_kwargs: expected)
    monkeypatch.setattr(route_service, "_get_json", lambda _url: (_ for _ in ()).throw(AssertionError("OSRM should not run")))
    assert route_service.route([(1, 2), (2, 3)]) == expected


def test_invalid_route_coordinates_are_rejected():
    try:
        route_service.route([(181, 20), (82, 25)])
    except ValueError as exc:
        assert "outside valid bounds" in str(exc)
    else:
        raise AssertionError("invalid coordinates must fail validation")


def test_optimization_can_preserve_stop_order(monkeypatch):
    expected = {"routes": [{"distance_km": 5}], "provider": "openstreetmap-osrm"}
    monkeypatch.setattr(route_service, "route", lambda points, **kwargs: expected)
    assert route_service.optimize([(82.9, 25.3), (83, 25.4)], preserve_order=True) == expected
