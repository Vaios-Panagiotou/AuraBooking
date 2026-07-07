import asyncio
import os
import re
from difflib import SequenceMatcher
from time import monotonic
from unicodedata import normalize

import httpx
from fastapi import APIRouter, HTTPException, Query
from unidecode import unidecode

router = APIRouter(tags=["Location"])

GREECE_VIEWBOX = "19.2477,41.7489,29.7297,34.7006"
GREECE_BBOX = "19.2477,34.7006,29.7297,41.7489"
GEOCODER_HEADERS = {
    "User-Agent": os.getenv(
        "GEOCODER_USER_AGENT",
        "AuraBooking/1.0 (event location search; local development)",
    ),
    "Accept-Language": "el,en;q=0.8",
}
_cache: dict[str, tuple[float, dict]] = {}
_cache_ttl = 60 * 60 * 24
_city_cache: dict[str, tuple[float, tuple[str, str]]] = {}
_nominatim_lock = asyncio.Lock()
_last_nominatim_request = 0.0


def _normalise(value: str | None) -> str:
    decomposed = normalize("NFKD", unidecode(str(value or "")))
    return "".join(char for char in decomposed if char.isalnum()).casefold()


def _address_text(result: dict) -> str:
    address = result.get("address") or result.get("properties") or {}
    return " ".join(str(value) for value in [
        address.get("road"), address.get("pedestrian"), address.get("house_number"),
        address.get("city"), address.get("town"), address.get("municipality"),
        address.get("suburb"), address.get("county"), result.get("display_name"),
    ] if value)


def _without_house_number(address: str) -> str:
    return re.sub(r"\b\d+[A-Za-zΑ-Ωα-ω-]*\b", "", address).strip(" ,-\t")


def _house_number(address: str) -> str:
    match = re.search(r"(?:^|[\s,])([0-9]+[A-Za-zΑ-Ωα-ω-]?)\s*$", address)
    return match.group(1).casefold() if match else ""


def _road_similarity(result: dict, address: str) -> float:
    details = result.get("address") or {}
    result_road = details.get("road") or details.get("pedestrian") or result.get("display_name") or ""
    requested_road = _without_house_number(address) or address
    return SequenceMatcher(None, _normalise(requested_road), _normalise(result_road)).ratio()


def _greeklish_to_greek(value: str) -> str:
    replacements = (
        ("th", "θ"), ("ch", "χ"), ("ps", "ψ"), ("ks", "ξ"), ("ou", "ου"),
        ("ai", "αι"), ("ei", "ει"), ("oi", "οι"), ("mp", "μπ"), ("nt", "ντ"),
        ("gk", "γκ"), ("tz", "τζ"), ("ts", "τσ"),
        ("a", "α"), ("b", "β"), ("v", "β"), ("g", "γ"), ("d", "δ"),
        ("e", "ε"), ("z", "ζ"), ("i", "ι"), ("k", "κ"), ("l", "λ"),
        ("m", "μ"), ("n", "ν"), ("x", "χ"), ("o", "ο"), ("p", "π"),
        ("r", "ρ"), ("s", "σ"), ("t", "τ"), ("y", "υ"), ("f", "φ"),
        ("h", "η"), ("u", "υ"), ("w", "ω"), ("c", "κ"),
    )
    result = value.casefold()
    for latin, greek in replacements:
        result = result.replace(latin, greek)
    return result


def _city_text(details: dict) -> str:
    return " ".join(str(details.get(key) or "") for key in (
        "city", "town", "village", "municipality", "suburb", "county", "district", "locality"
    ))


def _city_similarity(details: dict, city: str) -> float:
    wanted = _normalise(city)
    available = _normalise(_city_text(details))
    if not wanted or not available:
        return 0.0
    if wanted in available:
        return 1.0
    return SequenceMatcher(None, wanted, available).ratio()


def _score(result: dict, address: str, city: str) -> float:
    details = result.get("address") or {}
    city_score = _city_similarity(details, city)
    road_score = _road_similarity(result, address)
    requested_number = _house_number(address)
    returned_number = str(details.get("house_number") or "")
    number_score = 1.0 if requested_number and requested_number == returned_number.casefold() else 0.0
    return city_score * 45 + road_score * 35 + number_score * 20


def _result_payload(result: dict, address: str, city: str, source: str) -> dict | None:
    try:
        if source == "photon":
            longitude, latitude = result["geometry"]["coordinates"]
            properties = result.get("properties") or {}
            label = ", ".join(str(value) for value in [
                properties.get("name"), properties.get("street"), properties.get("housenumber"),
                properties.get("city"), properties.get("country"),
            ] if value)
            result = {
                "lat": latitude,
                "lon": longitude,
                "display_name": label,
                "address": {
                    "road": properties.get("street") or properties.get("name"),
                    "house_number": properties.get("housenumber"),
                    "city": properties.get("city"),
                    "town": properties.get("district"),
                    "municipality": properties.get("municipality"),
                    "county": properties.get("county"),
                    "locality": properties.get("locality"),
                    "country_code": str(properties.get("countrycode") or "").lower(),
                },
            }
        latitude = round(float(result["lat"]), 5)
        longitude = round(float(result["lon"]), 5)
    except (KeyError, TypeError, ValueError):
        return None
    if not (34.7 <= latitude <= 41.75 and 19.24 <= longitude <= 29.73):
        return None
    details = result.get("address") or {}
    if _city_similarity(details, city) < 0.55:
        return None
    requested_number = _house_number(address)
    exact_number = bool(requested_number and requested_number == str(details.get("house_number") or "").casefold())
    return {
        "latitude": latitude,
        "longitude": longitude,
        "label": result.get("display_name") or _address_text(result),
        "quality": "exact" if exact_number else "street",
        "source": source,
        "score": _score(result, address, city),
        "_exact_number": exact_number,
        "_road_match": _road_similarity(result, address),
    }


async def _nominatim_search(client: httpx.AsyncClient, params: dict) -> list[dict]:
    global _last_nominatim_request
    async with _nominatim_lock:
        delay = 1.05 - (monotonic() - _last_nominatim_request)
        if delay > 0:
            await asyncio.sleep(delay)
        response = await client.get("https://nominatim.openstreetmap.org/search", params={
            "format": "jsonv2",
            "addressdetails": 1,
            "namedetails": 1,
            "limit": 10,
            "countrycodes": "gr",
            **params,
        })
        _last_nominatim_request = monotonic()
    response.raise_for_status()
    payload = response.json()
    return payload if isinstance(payload, list) else []


async def _resolve_city_bounds(client: httpx.AsyncClient, city: str) -> tuple[str, str] | None:
    cache_key = _normalise(city)
    cached = _city_cache.get(cache_key)
    if cached and monotonic() - cached[0] < _cache_ttl * 7:
        return cached[1]

    city_queries = [city]
    greek_city = _greeklish_to_greek(city)
    if greek_city != city.casefold():
        city_queries.append(greek_city)
    results: list[dict] = []
    for city_query in city_queries:
        city_results = await _nominatim_search(client, {
            "q": f"{city_query}, Greece",
            "featuretype": "city",
        })
        matching = []
        for result in city_results:
            result_name = _normalise(result.get("display_name"))
            similarity = SequenceMatcher(None, cache_key, result_name[:max(len(cache_key), 1)]).ratio()
            if cache_key in result_name or similarity >= 0.7:
                matching.append(result)
        if matching:
            results = matching
            break

    if not results:
        return None
    result = max(results, key=lambda item: float(item.get("importance") or 0))
    try:
        south, north, west, east = (float(value) for value in result["boundingbox"])
    except (KeyError, TypeError, ValueError):
        return None
    padding = 0.025
    bounds = (
        f"{west - padding},{north + padding},{east + padding},{south - padding}",
        f"{west - padding},{south - padding},{east + padding},{north + padding}",
    )
    _city_cache[cache_key] = (monotonic(), bounds)
    return bounds


@router.get("/locations/geocode", summary="Find a Greek address")
async def geocode_event_location(
    address: str = Query(min_length=2, max_length=128),
    city: str = Query(min_length=2, max_length=64),
):
    cache_key = f"v5|{_normalise(address)}|{_normalise(city)}"
    cached = _cache.get(cache_key)
    if cached and monotonic() - cached[0] < _cache_ttl:
        return cached[1]

    candidates: list[dict] = []
    provider_available = False
    timeout = httpx.Timeout(8.0, connect=4.0)
    async with httpx.AsyncClient(timeout=timeout, headers=GEOCODER_HEADERS) as client:
        city_bounds = None
        try:
            city_bounds = await _resolve_city_bounds(client, city)
            provider_available = True
        except (httpx.HTTPError, ValueError):
            pass
        nominatim_viewbox, photon_bbox = city_bounds or (GREECE_VIEWBOX, GREECE_BBOX)
        greek_address = _greeklish_to_greek(address)
        greek_city = _greeklish_to_greek(city)
        nominatim_queries = [
            {
                "street": address,
                "city": city,
                "country": "Greece",
            },
            {
                "q": f"{address}, {city}, Greece",
            },
            {
                "q": f"{greek_address}, {greek_city}, Ελλάδα",
            },
        ]
        for query_params in nominatim_queries:
            try:
                response_items = await _nominatim_search(client, {
                    "viewbox": nominatim_viewbox,
                    "bounded": 1,
                    "layer": "address",
                    **query_params,
                })
                provider_available = True
                candidates.extend(
                    payload for item in response_items
                    if (payload := _result_payload(item, address, city, "nominatim"))
                )
            except (httpx.HTTPError, ValueError):
                pass
            if candidates and (not _house_number(address) or any(
                item["_exact_number"] and item["_road_match"] >= 0.45 for item in candidates
            )):
                break

        best_nominatim_score = max((item["score"] for item in candidates), default=0)
        if best_nominatim_score < 75:
            photon_addresses = [address, greek_address]
            street_without_number = _without_house_number(address)
            if street_without_number and street_without_number != address:
                photon_addresses.append(street_without_number)
                photon_addresses.append(_greeklish_to_greek(street_without_number))
            photon_addresses = list(dict.fromkeys(photon_addresses))
            for photon_address in photon_addresses:
                try:
                    photon = await client.get("https://photon.komoot.io/api/", params={
                        "q": f"{photon_address}, {city}, Greece",
                        "limit": 10,
                        "lang": "en",
                        "countrycode": "GR",
                        "bbox": photon_bbox,
                    })
                    photon.raise_for_status()
                    provider_available = True
                    photon_results = [
                        payload for item in photon.json().get("features", [])
                        if (payload := _result_payload(item, address, city, "photon"))
                    ]
                    candidates.extend(photon_results)
                    if photon_results and (not _house_number(address) or any(
                        item["_exact_number"] and item["_road_match"] >= 0.45 for item in photon_results
                    )):
                        break
                except (httpx.HTTPError, ValueError):
                    pass

    if not candidates:
        if cached:
            return cached[1]
        if not provider_available:
            raise HTTPException(503, "Η υπηρεσία αναζήτησης τοποθεσίας δεν είναι προσωρινά διαθέσιμη.")
        raise HTTPException(404, "Δεν βρέθηκε η συγκεκριμένη διεύθυνση στην Ελλάδα.")

    exact_candidates = [
        item for item in candidates
        if item["_exact_number"] and item["_road_match"] >= 0.60
    ]
    road_candidates = [item for item in candidates if item["_road_match"] >= 0.60]
    best = max(exact_candidates or road_candidates or candidates, key=lambda item: item["score"])
    if best["score"] < 35:
        raise HTTPException(404, "Δεν βρέθηκε αρκετά ακριβής αντιστοίχιση για αυτή τη διεύθυνση στην Ελλάδα.")
    best.pop("score", None)
    best.pop("_exact_number", None)
    best.pop("_road_match", None)
    if len(_cache) >= 500:
        oldest_key = min(_cache, key=lambda key: _cache[key][0])
        _cache.pop(oldest_key, None)
    _cache[cache_key] = (monotonic(), best)
    return best
