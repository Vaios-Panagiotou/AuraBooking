from __future__ import annotations

import argparse
import csv
import math
import pickle
import random
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from app.utils.recommendation import BiasedMatrixFactorization, Interaction


PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DATASET_DIR = PROJECT_ROOT / "dataset" / "rel_event_csvs"
DEFAULT_OUTPUT_PATH = Path(__file__).resolve().parent / "artifacts" / "bmf_model.pkl"


def _int_or_none(value: str | None) -> int | None:
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    try:
        return int(float(value))
    except ValueError:
        return None


def _merge_rating(
    ratings: dict[tuple[int, int], float],
    user_id: int | None,
    event_id: int | None,
    rating: float | None,
) -> None:
    if user_id is None or event_id is None or rating is None:
        return
    key = (user_id, event_id)
    ratings[key] = max(ratings.get(key, 0.0), rating)


def load_kaggle_interactions(
    dataset_dir: Path,
    max_interactions: int | None = None,
    include_negative_attendees: bool = False,
) -> list[Interaction]:
    ratings: dict[tuple[int, int], float] = {}

    interest_path = dataset_dir / "event_interest.csv"
    with interest_path.open(newline="", encoding="utf-8") as file:
        for row in csv.DictReader(file):
            user_id = _int_or_none(row.get("user"))
            event_id = _int_or_none(row.get("event"))
            interested = row.get("interested") == "1"
            not_interested = row.get("not_interested") == "1"
            invited = row.get("invited") == "1"

            if interested:
                rating = 4.0
            elif not_interested:
                rating = 1.0
            elif invited:
                rating = 2.0
            else:
                rating = None

            _merge_rating(ratings, user_id, event_id, rating)
            if max_interactions and len(ratings) >= max_interactions:
                return _to_interactions(ratings)

    attendees_path = dataset_dir / "event_attendees.csv"
    with attendees_path.open(newline="", encoding="utf-8") as file:
        for row in csv.DictReader(file):
            user_id = _int_or_none(row.get("user_id"))
            event_id = _int_or_none(row.get("event"))
            status = (row.get("status") or "").strip().lower()

            if status == "yes":
                rating = 5.0
            elif include_negative_attendees and status:
                rating = 2.0
            else:
                rating = None

            _merge_rating(ratings, user_id, event_id, rating)
            if max_interactions and len(ratings) >= max_interactions:
                break

    return _to_interactions(ratings)


def _to_interactions(ratings: dict[tuple[int, int], float]) -> list[Interaction]:
    return [
        Interaction(user_id=user_id, event_id=event_id, rating=rating)
        for (user_id, event_id), rating in ratings.items()
    ]


def split_leave_one_out(
    interactions: list[Interaction],
    seed: int,
) -> tuple[list[Interaction], list[Interaction]]:
    by_user: dict[int, list[Interaction]] = defaultdict(list)
    for interaction in interactions:
        by_user[interaction.user_id].append(interaction)

    rng = random.Random(seed)
    train: list[Interaction] = []
    validation: list[Interaction] = []

    for user_rows in by_user.values():
        if len(user_rows) < 2:
            train.extend(user_rows)
            continue
        held_out = rng.choice(user_rows)
        validation.append(held_out)
        train.extend(row for row in user_rows if row != held_out)

    return train, validation


def rmse(model: BiasedMatrixFactorization, validation: list[Interaction]) -> float | None:
    if not validation:
        return None
    squared_error = 0.0
    for row in validation:
        prediction = model.predict(row.user_id, row.event_id)
        squared_error += (row.rating - prediction) ** 2
    return math.sqrt(squared_error / len(validation))


def recall_at_k(
    model: BiasedMatrixFactorization,
    train: list[Interaction],
    validation: list[Interaction],
    k: int = 10,
) -> float | None:
    if not validation:
        return None

    train_items_by_user: dict[int, set[int]] = defaultdict(set)
    all_items = {row.event_id for row in train}
    for row in train:
        train_items_by_user[row.user_id].add(row.event_id)

    hits = 0
    evaluated = 0
    for row in validation:
        candidates = [item_id for item_id in all_items if item_id not in train_items_by_user[row.user_id]]
        if row.event_id not in candidates:
            candidates.append(row.event_id)
        if not candidates:
            continue
        top_items = sorted(
            candidates,
            key=lambda item_id: model.predict(row.user_id, item_id),
            reverse=True,
        )[:k]
        hits += int(row.event_id in top_items)
        evaluated += 1

    return hits / evaluated if evaluated else None


def train(args: argparse.Namespace) -> dict[str, object]:
    dataset_dir = Path(args.dataset_dir).expanduser().resolve()
    output_path = Path(args.output).expanduser().resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    interactions = load_kaggle_interactions(
        dataset_dir,
        max_interactions=args.max_interactions,
        include_negative_attendees=args.include_negative_attendees,
    )
    if not interactions:
        raise RuntimeError(f"No interactions found in {dataset_dir}")

    train_rows, validation_rows = split_leave_one_out(interactions, args.seed)
    model = BiasedMatrixFactorization(
        factors=args.factors,
        epochs=args.epochs,
        learning_rate=args.learning_rate,
        regularization=args.regularization,
        seed=args.seed,
    )
    model.fit(train_rows)

    metrics = {
        "rmse": rmse(model, validation_rows),
        "recall_at_10": recall_at_k(model, train_rows, validation_rows, 10),
    }
    metadata = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_dir": str(dataset_dir),
        "interactions": len(interactions),
        "train_interactions": len(train_rows),
        "validation_interactions": len(validation_rows),
        "users": len({row.user_id for row in interactions}),
        "items": len({row.event_id for row in interactions}),
        "factors": args.factors,
        "epochs": args.epochs,
        "learning_rate": args.learning_rate,
        "regularization": args.regularization,
        "seed": args.seed,
        **metrics,
    }

    with output_path.open("wb") as file:
        pickle.dump({"model": model, "metadata": metadata}, file)

    return metadata


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Train the AuraBooking Biased Matrix Factorization recommender from the Kaggle event dataset.",
    )
    parser.add_argument("--dataset-dir", default=str(DEFAULT_DATASET_DIR))
    parser.add_argument("--output", default=str(DEFAULT_OUTPUT_PATH))
    parser.add_argument("--max-interactions", type=int, default=None)
    parser.add_argument("--include-negative-attendees", action="store_true")
    parser.add_argument("--factors", type=int, default=32)
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--learning-rate", type=float, default=0.01)
    parser.add_argument("--regularization", type=float, default=0.05)
    parser.add_argument("--seed", type=int, default=42)
    return parser


def main() -> None:
    args = build_parser().parse_args()
    metadata = train(args)
    print("Saved recommender artifact")
    for key, value in metadata.items():
        print(f"{key}: {value}")


if __name__ == "__main__":
    main()
