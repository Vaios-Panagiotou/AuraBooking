from __future__ import annotations

import copy
import random
from dataclasses import dataclass
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.enums import Booking_state, Event_state
from app.models import Booking, Event, Event_Visit, Ticket_Type, User
from app.services import recommender_service


@dataclass(frozen=True)
class Interaction:
    user_id: int
    event_id: int
    rating: float


@dataclass(frozen=True)
class ScoredEvent:
    event: Event
    score: float
    reason: str
    reason_code: str
    min_ticket_price: Decimal | None
    model_score: float | None = None
    category_bonus: float = 0.0
    matched_categories: tuple[str, ...] = ()


class BiasedMatrixFactorization:
    """Small from-scratch biased matrix factorization trained with SGD."""

    def __init__(
        self,
        factors: int = 12,
        epochs: int = 80,
        learning_rate: float = 0.015,
        regularization: float = 0.035,
        seed: int = 42,
    ):
        self.factors = factors
        self.epochs = epochs
        self.learning_rate = learning_rate
        self.regularization = regularization
        self.seed = seed
        self.global_mean = 0.0
        self.user_bias: list[float] = []
        self.item_bias: list[float] = []
        self.user_factors: list[list[float]] = []
        self.item_factors: list[list[float]] = []
        self.user_index: dict[int, int] = {}
        self.item_index: dict[int, int] = {}

    def fit(self, interactions: list[Interaction]) -> None:
        if not interactions:
            return

        users = sorted({interaction.user_id for interaction in interactions})
        items = sorted({interaction.event_id for interaction in interactions})
        self.user_index = {user_id: index for index, user_id in enumerate(users)}
        self.item_index = {event_id: index for index, event_id in enumerate(items)}
        self.global_mean = sum(i.rating for i in interactions) / len(interactions)
        rng = random.Random(self.seed)
        self.user_bias = [0.0 for _ in users]
        self.item_bias = [0.0 for _ in items]
        self.user_factors = [
            [rng.uniform(-0.05, 0.05) for _ in range(self.factors)]
            for _ in users
        ]
        self.item_factors = [
            [rng.uniform(-0.05, 0.05) for _ in range(self.factors)]
            for _ in items
        ]

        training_rows = [
            (self.user_index[i.user_id], self.item_index[i.event_id], i.rating)
            for i in interactions
        ]

        for _ in range(self.epochs):
            rng.shuffle(training_rows)
            for user_idx, item_idx, rating in training_rows:
                prediction = self._predict_index(user_idx, item_idx)
                error = rating - prediction

                self.user_bias[user_idx] += self.learning_rate * (
                    error - self.regularization * self.user_bias[user_idx]
                )
                self.item_bias[item_idx] += self.learning_rate * (
                    error - self.regularization * self.item_bias[item_idx]
                )

                for factor_idx in range(self.factors):
                    user_factor = self.user_factors[user_idx][factor_idx]
                    item_factor = self.item_factors[item_idx][factor_idx]
                    self.user_factors[user_idx][factor_idx] += self.learning_rate * (
                        error * item_factor - self.regularization * user_factor
                    )
                    self.item_factors[item_idx][factor_idx] += self.learning_rate * (
                        error * user_factor - self.regularization * item_factor
                    )

    def fine_tune(self, interactions: list[Interaction], epochs: int = 80) -> None:
        """Add a new ID namespace and train it from the pretrained latent space."""
        if not interactions:
            return

        rng = random.Random(self.seed + len(interactions))
        user_centroid = _factor_centroid(self.user_factors, self.factors)
        item_centroid = _factor_centroid(self.item_factors, self.factors)

        for user_id in sorted({row.user_id for row in interactions}):
            if user_id not in self.user_index:
                self.user_index[user_id] = len(self.user_bias)
                self.user_bias.append(0.0)
                self.user_factors.append(
                    [value + rng.uniform(-0.01, 0.01) for value in user_centroid]
                )
        for event_id in sorted({row.event_id for row in interactions}):
            if event_id not in self.item_index:
                self.item_index[event_id] = len(self.item_bias)
                self.item_bias.append(0.0)
                self.item_factors.append(
                    [value + rng.uniform(-0.01, 0.01) for value in item_centroid]
                )

        training_rows = [
            (self.user_index[row.user_id], self.item_index[row.event_id], row.rating)
            for row in interactions
        ]
        for _ in range(epochs):
            rng.shuffle(training_rows)
            for user_idx, item_idx, rating in training_rows:
                prediction = self._predict_index(user_idx, item_idx)
                error = rating - prediction

                self.user_bias[user_idx] += self.learning_rate * (
                    error - self.regularization * self.user_bias[user_idx]
                )
                self.item_bias[item_idx] += self.learning_rate * (
                    error - self.regularization * self.item_bias[item_idx]
                )

                for factor_idx in range(self.factors):
                    user_factor = self.user_factors[user_idx][factor_idx]
                    item_factor = self.item_factors[item_idx][factor_idx]
                    self.user_factors[user_idx][factor_idx] += self.learning_rate * (
                        error * item_factor - self.regularization * user_factor
                    )
                    self.item_factors[item_idx][factor_idx] += self.learning_rate * (
                        error * user_factor - self.regularization * item_factor
                    )

    def predict(self, user_id: int, event_id: int) -> float:
        user_idx = self.user_index.get(user_id)
        item_idx = self.item_index.get(event_id)
        if user_idx is None and item_idx is None:
            return self.global_mean
        if user_idx is None:
            return self.global_mean + self.item_bias[item_idx]
        if item_idx is None:
            return self.global_mean + self.user_bias[user_idx]
        return self._predict_index(user_idx, item_idx)

    def _predict_index(self, user_idx: int, item_idx: int) -> float:
        dot_product = sum(
            self.user_factors[user_idx][factor_idx] * self.item_factors[item_idx][factor_idx]
            for factor_idx in range(self.factors)
        )
        return (
            self.global_mean
            + self.user_bias[user_idx]
            + self.item_bias[item_idx]
            + dot_product
        )


def _factor_centroid(rows: list[list[float]], factors: int) -> list[float]:
    if not rows:
        return [0.0 for _ in range(factors)]
    return [
        sum(row[factor_idx] for row in rows) / len(rows)
        for factor_idx in range(factors)
    ]


def record_event_visit(db: Session, user_id: int, event_id: int) -> Event_Visit:
    event = (
        db.query(Event)
        .where(Event.id == event_id)
        .first()
    )
    if event is None:
        raise HTTPException(404, f"Η εκδήλωση με κωδικό {event_id} δεν βρέθηκε.")

    visit = (
        db.query(Event_Visit)
        .where(Event_Visit.user_id == user_id, Event_Visit.event_id == event_id)
        .first()
    )
    if visit is None:
        visit = Event_Visit(user_id=user_id, event_id=event_id, visit_count=1)
        db.add(visit)
    else:
        visit.visit_count += 1

    db.commit()
    db.refresh(visit)
    return visit


def recommend_events(db: Session, user_id: int, limit: int = 10) -> list[ScoredEvent]:
    candidate_events = _load_candidate_events(db)
    if not candidate_events:
        return []

    booked_event_ids = _booked_event_ids(db, user_id)
    visited_event_ids = _visited_event_ids(db, user_id)
    owned_event_ids = _owned_event_ids(db, user_id)
    excluded_event_ids = booked_event_ids | owned_event_ids

    candidates = [event for event in candidate_events if event.id not in excluded_event_ids]
    if not candidates:
        return []

    interactions = _load_interactions(db)
    pretrained_model = recommender_service.get_model()
    model = _live_model(interactions, pretrained_model)

    if model is None or user_id not in {row.user_id for row in interactions}:
        return _popular_events(db, candidates, visited_event_ids, limit, "popular")

    has_bookings = bool(booked_event_ids)
    reason = "model_booking_history" if has_bookings else "model_visit_history"
    model_user_id = _aura_model_id(user_id)
    booked_category_ids = _category_ids_for_events(db, booked_event_ids)
    visited_category_ids = _category_ids_for_events(db, visited_event_ids)
    scored = []
    for event in candidates:
        model_score = model.predict(model_user_id, _aura_model_id(event.id))
        category_bonus = _category_bonus(event, booked_category_ids, visited_category_ids)
        scored.append(
            ScoredEvent(
                event=event,
                score=round(model_score + category_bonus, 4),
                reason=reason,
                reason_code=_personalized_reason_code(category_bonus),
                min_ticket_price=_min_ticket_price(event),
                model_score=round(model_score, 4),
                category_bonus=category_bonus,
                matched_categories=_matched_category_names(
                    event,
                    booked_category_ids if category_bonus >= 1.0 else visited_category_ids,
                ),
            )
        )
    scored.sort(key=lambda item: (item.score, item.event.start_time), reverse=True)
    return scored[:limit]


def _live_model(
    interactions: list[Interaction],
    pretrained_model: BiasedMatrixFactorization | None,
) -> BiasedMatrixFactorization | None:
    if not interactions or pretrained_model is None:
        return None

    users = {interaction.user_id for interaction in interactions}
    events = {interaction.event_id for interaction in interactions}
    model_interactions = [
        Interaction(
            user_id=_aura_model_id(row.user_id),
            event_id=_aura_model_id(row.event_id),
            rating=row.rating,
        )
        for row in interactions
    ]
    pretrained_metadata = recommender_service.get_model_metadata()
    signature = tuple(
        (row.user_id, row.event_id, round(row.rating, 6))
        for row in sorted(interactions, key=lambda item: (item.user_id, item.event_id))
    ) + (("artifact", pretrained_metadata.get("trained_at"), pretrained_metadata.get("path")),)

    def train() -> BiasedMatrixFactorization:
        model = copy.deepcopy(pretrained_model)
        model.fine_tune(model_interactions, epochs=80)
        return model

    return recommender_service.get_live_model(
        signature,
        train,
        {
            "interactions": len(interactions),
            "users": len(users),
            "events": len(events),
            "source": "kaggle_pretrained_plus_aura_database",
            "pretrained_users": len(pretrained_model.user_index),
            "pretrained_events": len(pretrained_model.item_index),
        },
    )


def _aura_model_id(database_id: int) -> int:
    """Keep Aura IDs separate from the non-negative Kaggle ID namespace."""
    return -database_id


def _load_interactions(db: Session) -> list[Interaction]:
    ratings: dict[tuple[int, int], float] = {}

    booking_rows = (
        db.query(
            Booking.user_id,
            Ticket_Type.event_id,
            func.sum(Booking.count).label("tickets_count"),
        )
        .join(Ticket_Type, Booking.ticket_type_id == Ticket_Type.id)
        .join(Event, Ticket_Type.event_id == Event.id)
        .where(
            Booking.state == Booking_state.CONFIRMED,
        )
        .group_by(Booking.user_id, Ticket_Type.event_id)
        .all()
    )
    for user_id, event_id, tickets_count in booking_rows:
        ratings[(user_id, event_id)] = 5.0

    visit_rows = (
        db.query(Event_Visit.user_id, Event_Visit.event_id, Event_Visit.visit_count)
        .join(Event, Event_Visit.event_id == Event.id)
        .all()
    )
    for user_id, event_id, visit_count in visit_rows:
        ratings[(user_id, event_id)] = max(ratings.get((user_id, event_id), 0.0), 4.0)

    return [
        Interaction(user_id=user_id, event_id=event_id, rating=rating)
        for (user_id, event_id), rating in ratings.items()
    ]


def _load_candidate_events(db: Session) -> list[Event]:
    return (
        db.query(Event)
        .options(selectinload(Event.ticket_types), selectinload(Event.categories))
        .where(
            Event.state == Event_state.PUBLISHED,
        )
        .all()
    )


def _booked_event_ids(db: Session, user_id: int) -> set[int]:
    rows = (
        db.query(Ticket_Type.event_id)
        .join(Booking, Booking.ticket_type_id == Ticket_Type.id)
        .where(
            Booking.user_id == user_id,
            Booking.state == Booking_state.CONFIRMED,
        )
        .distinct()
        .all()
    )
    return {event_id for (event_id,) in rows}


def _visited_event_ids(db: Session, user_id: int) -> set[int]:
    rows = db.query(Event_Visit.event_id).where(Event_Visit.user_id == user_id).all()
    return {event_id for (event_id,) in rows}


def _category_ids_for_events(db: Session, event_ids: set[int]) -> set[int]:
    if not event_ids:
        return set()
    events = (
        db.query(Event)
        .options(selectinload(Event.categories))
        .where(Event.id.in_(event_ids))
        .all()
    )
    return {category.id for event in events for category in event.categories}


def _category_bonus(
    event: Event,
    booked_category_ids: set[int],
    visited_category_ids: set[int],
) -> float:
    event_category_ids = {category.id for category in event.categories}
    if event_category_ids & booked_category_ids:
        return 1.0
    if event_category_ids & visited_category_ids:
        return 0.4
    return 0.0


def _personalized_reason_code(category_bonus: float) -> str:
    if category_bonus >= 1.0:
        return "category_booked"
    if category_bonus > 0.0:
        return "category_visited"
    return "visit_history"


def _matched_category_names(event: Event, category_ids: set[int]) -> tuple[str, ...]:
    return tuple(
        sorted(category.name for category in event.categories if category.id in category_ids)
    )


def _owned_event_ids(db: Session, user_id: int) -> set[int]:
    me = db.query(User).where(User.id == user_id).first()
    if me is None:
        return set()
    my_events = [event.id for event in me.own_events]
    return set(my_events)


def _popular_events(
    db: Session,
    candidates: list[Event],
    visited_event_ids: set[int],
    limit: int,
    reason: str,
) -> list[ScoredEvent]:
    popularity = _event_popularity(db)
    scored = [
        ScoredEvent(
            event=event,
            score=round(popularity.get(event.id, 0.0), 4),
            reason="visit_history" if event.id in visited_event_ids else reason,
            reason_code=(
                "visit_history"
                if event.id in visited_event_ids
                else "cold_start_popularity"
            ),
            min_ticket_price=_min_ticket_price(event),
        )
        for event in candidates
    ]
    scored.sort(key=lambda item: (item.score, item.event.start_time), reverse=True)
    return scored[:limit]


def _event_popularity(db: Session) -> dict[int, float]:
    scores: dict[int, float] = {}

    booking_rows = (
        db.query(Ticket_Type.event_id, func.sum(Booking.count))
        .join(Booking, Booking.ticket_type_id == Ticket_Type.id)
        .where(Booking.state == Booking_state.CONFIRMED)
        .group_by(Ticket_Type.event_id)
        .all()
    )
    for event_id, tickets_count in booking_rows:
        scores[event_id] = scores.get(event_id, 0.0) + 3.0 * float(tickets_count)

    visit_rows = (
        db.query(Event_Visit.event_id, func.sum(Event_Visit.visit_count))
        .group_by(Event_Visit.event_id)
        .all()
    )
    for event_id, visit_count in visit_rows:
        scores[event_id] = scores.get(event_id, 0.0) + float(visit_count)

    return scores


def _min_ticket_price(event: Event) -> Decimal | None:
    active_prices = [
        ticket_type.price
        for ticket_type in event.ticket_types
    ]
    return min(active_prices) if active_prices else None
